<?php

namespace App\Services;

use App\Models\Booking;
use App\Models\Payment;
use App\Models\ShowtimeSeat;
use App\Payments\DarajaGateway;
use App\Payments\PaymentException;
use App\Payments\PaymentGateway;
use Illuminate\Support\Facades\DB;

class PaymentService
{
    public function __construct(private PaymentGateway $gateway, private BookingService $bookings) {}

    public function startMpesa(Booking $booking, string $rawPhone): Payment
    {
        $phone = DarajaGateway::normalizePhone($rawPhone) ?? throw new PaymentException('Enter a valid Safaricom number, e.g. 0712 345 678.');

        $payment = DB::transaction(function () use ($booking, $phone) {
            $b = Booking::whereKey($booking->id)->lockForUpdate()->firstOrFail();
            if ($b->status !== 'pending') throw new PaymentException('This booking can no longer be paid.');
            // Duplicate-prompt guard: reuse an STK request that is still fresh.
            $open = $b->payments()->where('gateway', 'mpesa')->where('status', 'pending')
                ->where('created_at', '>', now()->subSeconds(60))->first();
            if ($open) return $open->setAttribute('reused', true);

            // Keep the seats while the customer enters their PIN.
            ShowtimeSeat::whereIn('id', $b->seat_ids)->where('status', 'held')
                ->update(['held_until' => now()->addMinutes(config('cinema.stk_grace_minutes'))]);

            return $b->payments()->create(['gateway' => 'mpesa', 'amount' => $b->total, 'phone' => $phone]);
        });
        if ($payment->reused ?? false) return $payment;

        try {
            $this->gateway->initiate($payment, $booking->reference);
        } catch (PaymentException $e) {
            $payment->update(['status' => 'failed', 'result_desc' => $e->getMessage()]);
            throw $e;
        } catch (\Throwable $e) {            // network/HTTP errors talking to Safaricom
            report($e);
            $payment->update(['status' => 'failed', 'result_desc' => 'Could not reach M-Pesa']);
            throw new PaymentException('Could not reach M-Pesa right now. Please try again in a moment.');
        }

        return $payment->fresh();
    }

    /** Daraja callback. The body is untrusted: we only use it to find the payment, then confirm with Daraja. */
    public function handleCallback(array $body): void
    {
        $cb = $body['Body']['stkCallback'] ?? null;
        if (! $cb || empty($cb['CheckoutRequestID'])) return;
        $payment = Payment::where('checkout_request_id', $cb['CheckoutRequestID'])->first();
        if (! $payment) return;

        $items = collect($cb['CallbackMetadata']['Item'] ?? [])->pluck('Value', 'Name');
        $payment->update(['callback_payload' => $body, 'result_code' => $cb['ResultCode'] ?? null, 'result_desc' => $cb['ResultDesc'] ?? null]);
        $this->reconcile($payment, $items['MpesaReceiptNumber'] ?? null, isset($items['Amount']) ? (int) $items['Amount'] : null);
    }

    /** Ask Daraja for the truth and settle exactly once. Used by callback, status polling and the sweeper job. */
    public function reconcile(Payment $payment, ?string $receipt = null, ?int $paidAmount = null): Payment
    {
        if ($payment->status !== 'pending') return $payment;
        try {
            $q = $this->gateway->query($payment);
        } catch (\Throwable $e) {
            report($e);
            return $payment;                    // transient: stay pending, retried by the sweeper
        }
        if ($q['status'] === 'pending') return $payment;

        return $this->settle($payment, $q['status'], $q['code'], $q['desc'], $receipt, $paidAmount);
    }

    public function settle(Payment $payment, string $status, ?int $code, ?string $desc, ?string $receipt = null, ?int $paidAmount = null): Payment
    {
        $final = DB::transaction(function () use ($payment, $status, $code, $desc, $receipt, $paidAmount) {
            $p = Payment::whereKey($payment->id)->lockForUpdate()->firstOrFail();
            if ($p->status !== 'pending') return $p;                 // duplicate delivery: no-op
            if ($status === 'succeeded' && $paidAmount !== null && $paidAmount < $p->amount) {
                $status = 'failed'; $desc = 'Amount paid less than amount due';
            }
            if ($status === 'succeeded' && $receipt && Payment::where('receipt', $receipt)->exists()) {
                return $p;                                           // receipt already used elsewhere
            }
            $p->update(['status' => $status, 'result_code' => $code, 'result_desc' => $desc, 'receipt' => $status === 'succeeded' ? $receipt : null]);

            return $p;
        });
        if ($final->status === 'succeeded') $this->bookings->finalizePaid($final->booking, 'mpesa');

        return $final;
    }

    /** What a client polling a booking should see. Reconciles with Daraja if the callback is late. */
    public function statusFor(Booking $booking): array
    {
        if ($booking->status === 'pending') {
            $pending = $booking->payments()->where('status', 'pending')->whereNotNull('checkout_request_id')->latest()->first();
            if ($pending && $pending->created_at->lt(now()->subSeconds(12))) $this->reconcile($pending);
            $booking->refresh();
        }
        $last = $booking->payments()->latest('id')->first();

        return ['status' => $booking->status, 'payment' => $last?->status,
            'message' => in_array($last?->status, ['failed', 'cancelled'], true) ? ($last->result_desc ?: 'Payment was not completed.') : null];
    }

    /** Sweeper: settle STK requests whose callback never arrived. */
    public function reconcilePending(): int
    {
        $n = 0;
        Payment::where('gateway', 'mpesa')->where('status', 'pending')->whereNotNull('checkout_request_id')
            ->where('created_at', '<', now()->subSeconds(30))->each(function (Payment $p) use (&$n) {
                if ($p->created_at->lt(now()->subMinutes(10))) {
                    $this->settle($p, 'failed', null, 'No response from customer'); $n++; return;
                }
                if ($this->reconcile($p)->status !== 'pending') $n++;
            });
        return $n;
    }
}

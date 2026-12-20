<?php

namespace App\Payments;

use App\Models\Payment;

/** Swap/add implementations (Daraja now, card later) without touching booking logic. */
interface PaymentGateway
{
    /** Start the charge; must fill checkout identifiers on the payment. */
    public function initiate(Payment $payment, string $reference): void;

    /** Ask the provider for the authoritative state. @return array{status:string,code:?int,desc:?string,amount:?int} status: succeeded|failed|cancelled|pending */
    public function query(Payment $payment): array;
}

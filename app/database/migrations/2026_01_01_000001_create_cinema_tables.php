<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('halls', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('screen_type')->default('2D');
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('seats', function (Blueprint $table) {
            $table->id();
            $table->foreignId('hall_id')->constrained()->cascadeOnDelete();
            $table->string('row_label', 3);
            $table->unsignedSmallInteger('number');
            $table->unsignedSmallInteger('grid_col'); // visual column incl. aisle gaps
            $table->string('type', 12)->default('standard'); // standard|vip|accessible
            $table->boolean('is_active')->default(true);
            $table->unique(['hall_id', 'row_label', 'number']);
        });

        Schema::create('movies', function (Blueprint $table) {
            $table->id();
            $table->string('title');
            $table->string('slug')->unique();
            $table->text('synopsis')->nullable();
            $table->string('genre')->nullable();
            $table->string('language')->default('English');
            $table->string('age_rating', 8)->default('PG');
            $table->unsignedSmallInteger('duration_min');
            $table->date('release_date')->nullable();
            $table->decimal('score', 3, 1)->nullable();
            $table->string('poster_url')->nullable();
            $table->string('backdrop_url')->nullable();
            $table->string('trailer_url')->nullable();
            $table->string('status', 16)->default('coming_soon')->index(); // now_showing|coming_soon|archived
            $table->timestamps();
        });

        Schema::create('showtimes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('movie_id')->constrained()->cascadeOnDelete();
            $table->foreignId('hall_id')->constrained();
            $table->dateTime('starts_at')->index();
            $table->dateTime('ends_at');
            $table->unsignedInteger('price_standard'); // KES
            $table->unsignedInteger('price_vip');
            $table->string('status', 12)->default('scheduled'); // scheduled|cancelled
            $table->timestamps();
        });

        Schema::create('promo_codes', function (Blueprint $table) {
            $table->id();
            $table->string('code')->unique();
            $table->string('name');
            $table->string('type', 8); // percent|fixed
            $table->unsignedInteger('value');
            $table->unsignedInteger('min_amount')->default(0);
            $table->unsignedInteger('max_uses')->nullable();
            $table->unsignedInteger('used_count')->default(0);
            $table->dateTime('starts_at')->nullable();
            $table->dateTime('ends_at')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('bookings', function (Blueprint $table) {
            $table->id();
            $table->string('reference', 12)->unique();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('cashier_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('showtime_id')->constrained();
            $table->string('channel', 10)->default('online'); // online|counter
            $table->string('customer_name');
            $table->string('phone', 20)->nullable();
            $table->string('email')->nullable();
            $table->string('status', 16)->default('pending')->index(); // pending|paid|expired|cancelled|needs_refund
            $table->unsignedInteger('subtotal');
            $table->unsignedInteger('discount')->default(0);
            $table->unsignedInteger('total');
            $table->foreignId('promo_code_id')->nullable()->constrained()->nullOnDelete();
            $table->string('payment_method', 12)->nullable(); // mpesa|cash|card
            $table->json('seat_ids'); // showtime_seat ids this booking intends to own (survives hold expiry)
            $table->dateTime('paid_at')->nullable();
            $table->timestamps();
        });

        // One row per seat per showtime = the single source of truth for inventory.
        Schema::create('showtime_seats', function (Blueprint $table) {
            $table->id();
            $table->foreignId('showtime_id')->constrained()->cascadeOnDelete();
            $table->foreignId('seat_id')->constrained();
            $table->unsignedInteger('price');
            $table->string('status', 10)->default('available'); // available|held|sold
            $table->string('hold_token', 64)->nullable()->index();
            $table->dateTime('held_until')->nullable();
            $table->foreignId('booking_id')->nullable()->constrained()->nullOnDelete();
            $table->unique(['showtime_id', 'seat_id']); // DB-level double-booking guard
            $table->index(['status', 'held_until']);
        });

        Schema::create('tickets', function (Blueprint $table) {
            $table->id();
            $table->foreignId('booking_id')->constrained()->cascadeOnDelete();
            $table->foreignId('showtime_seat_id')->constrained('showtime_seats'); // voided tickets keep history; seat state guards resale
            $table->string('code', 32)->unique();
            $table->string('status', 8)->default('valid'); // valid|used|void
            $table->dateTime('used_at')->nullable();
            $table->foreignId('used_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('ticket_scans', function (Blueprint $table) {
            $table->id();
            $table->foreignId('ticket_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('inspector_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('result', 20);
            $table->timestamp('scanned_at')->useCurrent();
        });

        Schema::create('payments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('booking_id')->constrained()->cascadeOnDelete();
            $table->string('gateway', 12); // mpesa|cash|card
            $table->unsignedInteger('amount');
            $table->string('phone', 20)->nullable();
            $table->string('status', 12)->default('pending')->index(); // pending|succeeded|failed|cancelled
            $table->string('merchant_request_id')->nullable();
            $table->string('checkout_request_id')->nullable()->unique();
            $table->string('receipt')->nullable()->unique(); // M-Pesa receipt: blocks duplicate processing
            $table->integer('result_code')->nullable();
            $table->string('result_desc')->nullable();
            $table->json('callback_payload')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        foreach (['payments', 'ticket_scans', 'tickets', 'showtime_seats', 'bookings', 'promo_codes', 'showtimes', 'movies', 'seats', 'halls'] as $t) {
            Schema::dropIfExists($t);
        }
    }
};

<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('locations', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('slug')->unique();
            $table->string('city')->nullable();
            $table->string('address')->nullable();
            $table->string('phone', 30)->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });
        Schema::table('halls', fn (Blueprint $t) => $t->foreignId('location_id')->nullable()->after('id')->constrained()->nullOnDelete());
        // Staff can be tied to one location (counter sales, ticket checks); null = all locations.
        Schema::table('users', fn (Blueprint $t) => $t->foreignId('location_id')->nullable()->constrained()->nullOnDelete());

        if (DB::table('halls')->exists()) {   // existing single-site installs keep working: everything moves to a first location
            $id = DB::table('locations')->insertGetId(['name' => 'Eldoret', 'slug' => 'eldoret', 'city' => 'Eldoret', 'is_active' => true, 'created_at' => now(), 'updated_at' => now()]);
            DB::table('halls')->update(['location_id' => $id]);
        }
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $t) { $t->dropConstrainedForeignId('location_id'); });
        Schema::table('halls', function (Blueprint $t) { $t->dropConstrainedForeignId('location_id'); });
        Schema::dropIfExists('locations');
    }
};

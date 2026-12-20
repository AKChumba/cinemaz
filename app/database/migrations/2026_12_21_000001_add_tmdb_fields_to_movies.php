<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('movies', function (Blueprint $table) {
            $table->unsignedInteger('tmdb_id')->nullable()->unique()->after('id');
            $table->string('tagline')->nullable()->after('title');
            $table->string('director')->nullable();
            $table->json('cast')->nullable();   // [{name, character, photo}]
        });
    }

    public function down(): void
    {
        Schema::table('movies', function (Blueprint $table) {
            $table->dropColumn(['tmdb_id', 'tagline', 'director', 'cast']);
        });
    }
};

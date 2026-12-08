<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Schedule::command('orders:release-expired-reservations')->everyFiveMinutes()->withoutOverlapping();
Schedule::command('observability:cleanup')->daily();
Schedule::command('observability:check')->everyTenMinutes();
Schedule::command('orvex:backup')->dailyAt('03:00');

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

<?php

return [
    'name' => 'Rupas Cinemaz',
    'location' => 'Eldoret, Kenya',
    'hold_minutes' => (int) env('SEAT_HOLD_MINUTES', 8),
    'stk_grace_minutes' => 5,        // keep seats while an STK prompt may still be answered
    'max_seats' => 10,
    'entry_open_hours' => 2,         // tickets scannable from N hours before start
    'ticket_key' => env('TICKET_SIGNING_KEY'),
    'sms_driver' => env('SMS_DRIVER', 'log'),
];

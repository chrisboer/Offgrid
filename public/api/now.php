<?php
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

$tz = new DateTimeZone('Europe/Amsterdam');
$now = new DateTimeImmutable('now', $tz);

echo json_encode([
    'date' => $now->format('Y-m-d'),
    'time' => $now->format('H:i'),
    'timeZone' => 'Europe/Amsterdam',
], JSON_UNESCAPED_UNICODE);

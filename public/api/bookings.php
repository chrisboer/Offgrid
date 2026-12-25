<?php
require_once __DIR__ . '/_bootstrap.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    api_json(405, ['error' => 'method_not_allowed']);
}

$payload = api_read_json();
$name = trim((string) ($payload['name'] ?? ''));
$email = trim((string) ($payload['email'] ?? ''));
$date = (string) ($payload['date'] ?? '');
$time = (string) ($payload['time'] ?? '');

if ($name === '' || !api_valid_email($email) || !api_valid_date($date) || !api_valid_time($time, $date)) {
    api_json(400, ['error' => 'invalid_payload']);
}

$booking = [
    'lang' => (string) ($payload['lang'] ?? 'nl'),
    'service' => (string) ($payload['service'] ?? 'algemeen'),
    'boatName' => (string) ($payload['boatName'] ?? ''),
    'boatLength' => (string) ($payload['boatLength'] ?? ''),
    'engine' => (string) ($payload['engine'] ?? ''),
    'note' => (string) ($payload['note'] ?? ''),
    'name' => $name,
    'phone' => (string) ($payload['phone'] ?? ''),
    'email' => $email,
    'date' => $date,
    'time' => $time,
];

try {
    $result = api_create_booking($booking);
    api_notify_customer($booking);
    api_json(201, ['ok' => true, 'id' => $result['id']]);
} catch (RuntimeException $e) {
    if ($e->getMessage() === 'slot_taken') {
        api_json(409, ['error' => 'slot_taken']);
    }
    api_json(500, ['error' => 'server_error']);
} catch (Throwable $e) {
    api_json(500, ['error' => 'server_error']);
}

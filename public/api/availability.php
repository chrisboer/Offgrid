<?php
require_once __DIR__ . '/_bootstrap.php';

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    api_json(405, ['error' => 'method_not_allowed']);
}

$date = (string) ($_GET['date'] ?? '');
if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $date)) {
    api_json(400, ['error' => 'invalid_date']);
}

api_json(200, ['date' => $date, 'taken' => api_taken_slots($date)]);

<?php
header('X-Content-Type-Options: nosniff');

function api_json(int $status, array $data): void {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

function api_read_json(): array {
    $raw = file_get_contents('php://input');
    if ($raw === false || $raw === '') {
        return [];
    }
    $data = json_decode($raw, true);
    if (!is_array($data)) {
        api_json(400, ['error' => 'invalid_json']);
    }
    return $data;
}

function api_hours_for_weekday(int $weekday): ?array {
    if ($weekday >= 1 && $weekday <= 4) {
        return ['open' => 16, 'close' => 20];
    }
    if ($weekday === 5 || $weekday === 6) {
        return ['open' => 9, 'close' => 17];
    }
    return null;
}

function api_valid_email(string $email): bool {
    return (bool) preg_match('/^[^\s@]+@[^\s@]+\.[^\s@]+$/', $email);
}

function api_valid_date(string $date): bool {
    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $date)) {
        return false;
    }
    $tz = new DateTimeZone('Europe/Amsterdam');
    $d = DateTimeImmutable::createFromFormat('Y-m-d', $date, $tz);
    if (!$d || $d->format('Y-m-d') !== $date) {
        return false;
    }
    if ((int) $d->format('w') === 0) {
        return false;
    }
    $today = new DateTimeImmutable('today', $tz);
    return $d >= $today;
}

function api_valid_time(string $time, string $date): bool {
    if (!preg_match('/^\d{2}:\d{2}$/', $time)) {
        return false;
    }
    [$h, $m] = array_map('intval', explode(':', $time));
    if ($m !== 0 && $m !== 30) {
        return false;
    }
    $tz = new DateTimeZone('Europe/Amsterdam');
    $d = DateTimeImmutable::createFromFormat('Y-m-d', $date, $tz);
    if (!$d) {
        return false;
    }
    $hours = api_hours_for_weekday((int) $d->format('w'));
    if ($hours === null) {
        return false;
    }
    return $h >= $hours['open'] && $h < $hours['close'];
}

function api_store_path(): string {
    $dir = __DIR__ . '/data';
    if (!is_dir($dir)) {
        mkdir($dir, 0750, true);
    }
    $ht = $dir . '/.htaccess';
    if (!is_file($ht)) {
        file_put_contents($ht, "Require all denied\n");
    }
    return $dir . '/bookings.json';
}

function api_load_bookings(): array {
    $path = api_store_path();
    if (!is_file($path)) {
        return [];
    }
    $data = json_decode((string) file_get_contents($path), true);
    return is_array($data) ? $data : [];
}

function api_save_bookings(array $bookings): void {
    file_put_contents(api_store_path(), json_encode($bookings, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE), LOCK_EX);
}

function api_taken_slots(string $date): array {
    $taken = [];
    foreach (api_load_bookings() as $item) {
        if (($item['date'] ?? '') === $date && ($item['time'] ?? '') !== '') {
            $taken[] = $item['time'];
        }
    }
    return $taken;
}

function api_create_booking(array $booking): array {
    $bookings = api_load_bookings();
    foreach ($bookings as $item) {
        if (($item['date'] ?? '') === $booking['date'] && ($item['time'] ?? '') === $booking['time']) {
            throw new RuntimeException('slot_taken', 409);
        }
    }
    $booking['id'] = 'live-' . time() . '-' . bin2hex(random_bytes(3));
    $booking['createdAt'] = (new DateTimeImmutable('now', new DateTimeZone('Europe/Amsterdam')))->format(DateTimeInterface::ATOM);
    $bookings[] = $booking;
    api_save_bookings($bookings);
    return ['id' => $booking['id']];
}

function api_mail_headers(string $replyTo = ''): string {
    $headers = [
        'From: Offgridnow <noreply@offgridnow.nl>',
        'MIME-Version: 1.0',
        'Content-Type: text/plain; charset=UTF-8',
        'Content-Transfer-Encoding: 8bit',
    ];
    if ($replyTo !== '' && api_valid_email($replyTo)) {
        $headers[] = 'Reply-To: ' . $replyTo;
    }
    return implode("\r\n", $headers);
}

function api_encode_subject(string $subject): string {
    return '=?UTF-8?B?' . base64_encode($subject) . '?=';
}

function api_service_label(string $service): string {
    $labels = [
        'victron' => 'Victron energie',
        'offgrid' => 'Offgrid boot of camper',
        'camper' => 'Camper offgrid',
        'zonnepanelen' => 'Zonnepanelen',
        'diy' => 'DIY-kit',
        'service' => 'Installatie & service',
        'solararch' => 'Point It SolarArch/Davits',
        'algemeen' => 'Eerste contact',
    ];
    return $labels[$service] ?? $service;
}

function api_notify_customer(array $booking): void {
    if (!function_exists('mail')) {
        return;
    }

    $adminTo = 'chrisboer@pointit.nl';
    $customerTo = trim((string) ($booking['email'] ?? ''));

    if ($adminTo !== '' && api_valid_email($adminTo)) {
        $subject = 'Offgridnow - nieuwe offerteaanvraag ' . ($booking['date'] ?? '') . ' ' . ($booking['time'] ?? '');
        $body = "Nieuwe offerteaanvraag\n\n"
            . 'Naam: ' . ($booking['name'] ?? '') . "\n"
            . 'E-mail: ' . ($booking['email'] ?? '') . "\n"
            . 'Telefoon: ' . ($booking['phone'] ?? '') . "\n"
            . 'Vakgebied: ' . ($booking['service'] ?? '') . "\n"
            . 'Boot / camper: ' . ($booking['boatName'] ?? '') . ' ' . ($booking['boatLength'] ?? '') . "\n"
            . 'Motor: ' . ($booking['engine'] ?? '') . "\n"
            . 'Datum: ' . ($booking['date'] ?? '') . "\n"
            . 'Tijd: ' . ($booking['time'] ?? '') . "\n"
            . 'Notitie: ' . ($booking['note'] ?? '') . "\n";
        @mail($adminTo, api_encode_subject($subject), $body, api_mail_headers($customerTo));
    }

    if ($customerTo === '' || !api_valid_email($customerTo)) {
        return;
    }

    $name = trim((string) ($booking['name'] ?? ''));
    $boat = trim(($booking['boatName'] ?? '') . ' ' . ($booking['boatLength'] ?? ''));
    $body = 'Beste' . ($name !== '' ? ' ' . $name : '') . ",\n\n"
        . "Bedankt voor uw aanvraag. We hebben deze gegevens ontvangen:\n\n"
        . 'Vakgebied: ' . api_service_label((string) ($booking['service'] ?? '')) . "\n"
        . 'Boot / camper: ' . ($boat !== '' ? $boat : '-') . "\n"
        . 'Motor: ' . ((($booking['engine'] ?? '') !== '') ? $booking['engine'] : '-') . "\n"
        . 'Datum: ' . ($booking['date'] ?? '') . "\n"
        . 'Tijd: ' . ($booking['time'] ?? '') . "\n"
        . 'Notitie: ' . ((($booking['note'] ?? '') !== '') ? $booking['note'] : '-') . "\n\n"
        . "We bevestigen uw aanvraag binnen één werkdag per e-mail. U kunt deze mail beantwoorden als u iets wilt wijzigen.\n\n"
        . "Offgridnow\n"
        . "https://offgridnow.nl\n";
    @mail($customerTo, api_encode_subject('Offgridnow - uw offerteaanvraag'), $body, api_mail_headers($adminTo));
}

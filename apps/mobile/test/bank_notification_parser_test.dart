import 'package:flutter_test/flutter_test.dart';
import 'package:nusarta/core/notifications/bank_notification_parser.dart';

void main() {
  test('parses incoming BCA transfer notification and balance', () {
    final parsed = BankNotificationParser.parse(
      'BCA: Transfer masuk sebesar Rp 2.500.000 dari PT Nusantara. '
      'Saldo akhir Rp 12.450.000.',
    );
    expect(parsed, isNotNull);
    expect(parsed!.institution, 'BCA');
    expect(parsed.isIncome, isTrue);
    expect(parsed.amount, 2500000);
    expect(parsed.detectedBalance, 12450000);
  });

  test('parses outgoing QRIS GoPay notification with category suggestion', () {
    final parsed = BankNotificationParser.parse(
      'GoPay: Pembayaran QRIS Rp 48.000 di GoFood Ayam Geprek berhasil.',
    );
    expect(parsed, isNotNull);
    expect(parsed!.institution, 'GoPay');
    expect(parsed.isIncome, isFalse);
    expect(parsed.amount, 48000);
    expect(parsed.suggestedCategory, 'Makanan & Minuman');
  });

  test('ignores OTP security notifications strictly', () {
    final parsed = BankNotificationParser.parse(
      'Kode OTP transaksi BCA Rp 500.000 adalah 482910. Jangan berikan.',
    );
    expect(parsed, isNull);
  });
}

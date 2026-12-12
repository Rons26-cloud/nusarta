import 'package:flutter_test/flutter_test.dart';
import 'package:nusarta/core/notifications/bank_notification_auto_sync.dart';
import 'package:nusarta/core/notifications/bank_notification_parser.dart';
import 'package:nusarta/data/models/account.dart';

void main() {
  test('parses incoming BCA transfer notification and balance', () {
    final parsed = BankNotificationParser.parse(
      'BCA: Transfer masuk sebesar Rp 2.500.000 dari PT Nusantara. '
      'Saldo akhir Rp 12.450.000.',
    );
    expect(parsed, isNotNull);
    expect(parsed!.institution, 'BCA');
    expect(parsed.isIncome, isTrue);
    expect(parsed.isEwallet, isFalse);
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
    expect(parsed.isEwallet, isTrue);
    expect(parsed.amount, 48000);
    expect(parsed.suggestedCategory, 'Makanan & Minuman');
  });

  test('ignores OTP and password security notifications strictly', () {
    final otp = BankNotificationParser.parse(
      'Kode OTP transaksi BCA Rp 500.000 adalah 482910. Jangan berikan.',
    );
    final pwd = BankNotificationParser.parse(
      'Reset kata sandi akun DANA Rp 100.000 berhasil.',
    );
    expect(otp, isNull);
    expect(pwd, isNull);
  });

  test('matches best active account by institution name or fallback', () {
    const bca = Account(
      id: 'a1',
      userId: 'u1',
      name: 'Bank BCA Utama',
      type: AccountType.bank,
      balance: 1000000,
    );
    const gopay = Account(
      id: 'a2',
      userId: 'u1',
      name: 'GoPay Harian',
      type: AccountType.ewallet,
      balance: 250000,
      isPrimary: true,
    );
    final parsedBca = BankNotificationParser.parse(
      'BCA: Transfer masuk Rp 500.000 dari Klien.',
    )!;
    final parsedMandiri = BankNotificationParser.parse(
      'Mandiri Livin: Transfer keluar Rp 120.000 berhasil.',
    )!;

    expect(
      BankNotificationAutoSync.matchBestAccount(parsedBca, [bca, gopay])?.id,
      'a1',
    );
    expect(
      BankNotificationAutoSync.matchBestAccount(
        parsedMandiri,
        [bca, gopay],
        preferredAccountId: 'a1',
      )?.id,
      'a1',
    );
    expect(
      BankNotificationAutoSync.matchBestAccount(
        parsedMandiri,
        [bca, gopay],
      )?.id,
      'a2',
    );
  });
}

import 'dart:convert';
import 'package:flutter/services.dart';

class ParsedBankNotification {
  const ParsedBankNotification({
    required this.institution,
    required this.isIncome,
    required this.amount,
    required this.title,
    required this.suggestedCategory,
    required this.rawText,
    this.detectedBalance,
  });

  final String institution;
  final bool isIncome;
  final double amount;
  final String title;
  final String suggestedCategory;
  final String rawText;
  final double? detectedBalance;

  bool get isEwallet {
    final lower = institution.toLowerCase();
    return lower.contains('gopay') ||
        lower.contains('ovo') ||
        lower.contains('dana') ||
        lower.contains('shopee') ||
        lower.contains('linkaja') ||
        lower.contains('flip');
  }

  String get dedupeKey =>
      '${institution.toLowerCase()}|${isIncome ? 'in' : 'out'}|'
      '${amount.toStringAsFixed(0)}|${title.toLowerCase()}';
}

class BankNotificationBridge {
  BankNotificationBridge._();
  static const _channel = MethodChannel('com.nusarta.app/bank_notifications');
  static void Function(ParsedBankNotification)? _liveListener;

  static Future<bool> isNativeSupported() async {
    try {
      final res = await _channel.invokeMethod<bool>('isNativeSupported');
      return res ?? false;
    } catch (_) {
      return false;
    }
  }

  static Future<bool> isAccessGranted() async {
    try {
      final res = await _channel.invokeMethod<bool>(
        'isNotificationAccessGranted',
      );
      return res ?? false;
    } catch (_) {
      return false;
    }
  }

  static Future<bool> requestNotificationPermission() async {
    try {
      final res = await _channel.invokeMethod<bool>(
        'requestDeviceNotificationPermission',
      );
      return res ?? false;
    } catch (_) {
      return false;
    }
  }

  static Future<void> openAccessSettings() async {
    try {
      await _channel.invokeMethod<bool>('openNotificationAccessSettings');
    } catch (_) {}
  }

  static void setLiveListener(
    void Function(ParsedBankNotification)? onNotification,
  ) {
    _liveListener = onNotification;
    if (onNotification == null) {
      _channel.setMethodCallHandler(null);
      return;
    }
    _channel.setMethodCallHandler((call) async {
      if (call.method != 'onBankNotification') return;
      final raw = call.arguments;
      if (raw is! String || raw.isEmpty) return;
      final parsed = _parseBridgeItemJson(raw);
      if (parsed != null) _liveListener?.call(parsed);
    });
  }

  static Future<List<ParsedBankNotification>> popPending() async {
    try {
      final raw = await _channel.invokeMethod<String>(
        'popPendingNotifications',
      );
      if (raw == null || raw.isEmpty) return const [];
      final list = jsonDecode(raw);
      if (list is! List) return const [];
      final out = <ParsedBankNotification>[];
      for (final item in list) {
        final parsed = _parseBridgeMap(item);
        if (parsed != null) out.add(parsed);
      }
      return out;
    } catch (_) {
      return const [];
    }
  }

  static ParsedBankNotification? _parseBridgeItemJson(String raw) {
    try {
      return _parseBridgeMap(jsonDecode(raw));
    } catch (_) {
      return null;
    }
  }

  static ParsedBankNotification? _parseBridgeMap(Object? item) {
    if (item is! Map) return null;
    final text = '${item['title'] ?? ''} ${item['text'] ?? ''}'.trim();
    return BankNotificationParser.parse(
      text,
      hintInstitution: item['institution'] as String?,
    );
  }
}

class BankNotificationParser {
  BankNotificationParser._();

  static final _otpPattern = RegExp(
    r'\b(otp|kode verifikasi|verification code|jangan berikan|kode keamanan|kata sandi|password)\b',
    caseSensitive: false,
  );

  static final _moneyPattern = RegExp(
    r'(?:rp\.?|idr)\s*([0-9][0-9.,]*)',
    caseSensitive: false,
  );

  static final _balancePattern = RegExp(
    r'(?:saldo(?:\s+akhir|\s+anda)?|sisa\s+saldo)\s*[:\-]?\s*(?:rp\.?|idr)\s*([0-9][0-9.,]*)',
    caseSensitive: false,
  );

  static const _institutions = <String, List<String>>{
    'BCA': ['bca', 'mybca', 'm-bca', 'flazz'],
    'blu by BCA': ['blu'],
    'Mandiri': ['mandiri', 'livin'],
    'BRI': ['bri', 'brimo'],
    'BNI': ['bni', 'wondr'],
    'BSI': ['bsi', 'byond'],
    'SeaBank': ['seabank'],
    'Bank Jago': ['jago'],
    'CIMB Niaga': ['cimb', 'octo'],
    'Jenius': ['jenius', 'btpn'],
    'OCBC': ['ocbc'],
    'BTN': ['btn'],
    'Permata': ['permata'],
    'Danamon': ['danamon'],
    'Allo Bank': ['allo bank', 'allobank'],
    'LINE Bank': ['line bank'],
    'Bank Mega': ['bank mega', 'm-smile'],
    'GoPay': ['gopay', 'gojek'],
    'OVO': ['ovo'],
    'DANA': ['dana'],
    'ShopeePay': ['shopeepay', 'shopee'],
    'LinkAja': ['linkaja'],
    'Flip': ['flip'],
  };

  static const _incomeHints = [
    'transfer masuk',
    'dana masuk',
    'uang masuk',
    'diterima',
    'menerima',
    'kredit',
    'cashback',
    'gaji',
    'top up masuk',
    'masuk sebesar',
    'berhasil diterima',
  ];

  static const _expenseHints = [
    'transfer ke',
    'berhasil transfer',
    'transfer berhasil',
    'pembayaran',
    'qris',
    'debit',
    'bayar',
    'belanja',
    'pembelian',
    'tarik tunai',
    'keluar sebesar',
    'transaksi berhasil',
  ];

  static ParsedBankNotification? parse(
    String rawText, {
    String? hintInstitution,
  }) {
    final clean = rawText.trim();
    if (clean.isEmpty || _otpPattern.hasMatch(clean)) return null;

    final balanceMatch = _balancePattern.firstMatch(clean);
    final detectedBalance =
        balanceMatch == null ? null : _parseAmount(balanceMatch.group(1)!);

    double? txAmount;
    for (final m in _moneyPattern.allMatches(clean)) {
      if (balanceMatch != null &&
          m.start >= balanceMatch.start &&
          m.end <= balanceMatch.end) {
        continue;
      }
      final val = _parseAmount(m.group(1)!);
      if (val != null && val > 0) {
        txAmount = val;
        break;
      }
    }
    if (txAmount == null || txAmount <= 0) return null;

    final lower = clean.toLowerCase();
    final isIncome = _detectIncome(lower);
    final institution = _detectInstitution(lower, hintInstitution);
    final category = _suggestCategory(lower, isIncome);
    final label =
        isIncome ? 'Pemasukan dari $institution' : 'Transaksi $institution';

    return ParsedBankNotification(
      institution: institution,
      isIncome: isIncome,
      amount: txAmount,
      title: _buildTitle(clean, label),
      suggestedCategory: category,
      rawText: clean,
      detectedBalance: detectedBalance,
    );
  }

  static bool _detectIncome(String lower) {
    for (final k in _incomeHints) {
      if (lower.contains(k)) return true;
    }
    for (final k in _expenseHints) {
      if (lower.contains(k)) return false;
    }
    return false;
  }

  static String _detectInstitution(String lower, String? hint) {
    if (hint != null && hint.trim().isNotEmpty) return hint.trim();
    for (final entry in _institutions.entries) {
      for (final kw in entry.value) {
        if (lower.contains(kw)) return entry.key;
      }
    }
    return 'Bank / E-Wallet';
  }

  static String _suggestCategory(String lower, bool isIncome) {
    if (isIncome) {
      if (lower.contains('gaji') || lower.contains('payroll')) return 'Gaji';
      if (lower.contains('cashback') || lower.contains('bonus')) {
        return 'Bonus & Hadiah';
      }
      return 'Pemasukan Lainnya';
    }
    if (lower.contains('gofood') ||
        lower.contains('kopi') ||
        lower.contains('resto') ||
        lower.contains('indomaret') ||
        lower.contains('alfamart') ||
        lower.contains('makan')) {
      return 'Makanan & Minuman';
    }
    if (lower.contains('grab') ||
        lower.contains('gojek') ||
        lower.contains('pertamina') ||
        lower.contains('tol') ||
        lower.contains('parkir')) {
      return 'Transportasi';
    }
    if (lower.contains('pln') ||
        lower.contains('listrik') ||
        lower.contains('pulsa') ||
        lower.contains('pdam') ||
        lower.contains('internet')) {
      return 'Tagihan & Utilitas';
    }
    if (lower.contains('shopee') ||
        lower.contains('tokopedia') ||
        lower.contains('qris') ||
        lower.contains('belanja')) {
      return 'Belanja';
    }
    return 'Pengeluaran Lainnya';
  }

  static String _buildTitle(String clean, String fallback) {
    final compact = clean.replaceAll(RegExp(r'\s+'), ' ');
    if (compact.length <= 48) return compact;
    return '${compact.substring(0, 45)}...';
  }

  static double? _parseAmount(String raw) {
    var s = raw.trim().replaceAll(RegExp(r'[^0-9.,]'), '');
    if (s.isEmpty) return null;
    if (RegExp(r',\d{2}$').hasMatch(s)) {
      s = s.replaceAll('.', '').replaceAll(',', '.');
    } else if (RegExp(r'\.\d{2}$').hasMatch(s) && !s.contains(',')) {
      // Standard decimal e.g. 50000.00
    } else {
      s = s.replaceAll('.', '').replaceAll(',', '');
    }
    return double.tryParse(s);
  }
}

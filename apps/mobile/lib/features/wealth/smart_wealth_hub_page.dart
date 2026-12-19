import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../core/security/security_integrity_service.dart';
import '../../core/theme/app_colors.dart';
import '../../providers/finance_providers.dart';
import '../../providers/locale_provider.dart';

/// Smart financial tools (Zakat Maal, Emergency Fund, KPR) + Device Integrity status.
class SmartWealthHubPage extends ConsumerStatefulWidget {
  const SmartWealthHubPage({super.key});

  @override
  ConsumerState<SmartWealthHubPage> createState() => _SmartWealthHubPageState();
}

class _SmartWealthHubPageState extends ConsumerState<SmartWealthHubPage> {
  final _goldPriceCtrl = TextEditingController(text: '1550000');
  final _monthlyExpCtrl = TextEditingController(text: '4500000');
  final _loanPrincipalCtrl = TextEditingController(text: '350000000');
  final _loanRateCtrl = TextEditingController(text: '8.5');
  final _loanYearsCtrl = TextEditingController(text: '15');
  final _fxAmountCtrl = TextEditingController(text: '100');
  final _splitTitleCtrl = TextEditingController(text: 'Makan Bareng');
  final _splitSubtotalCtrl = TextEditingController(text: '250000');
  final _splitPeopleCtrl = TextEditingController(text: '4');
  final _splitTaxCtrl = TextEditingController(text: '10');
  final _umkmRevenueCtrl = TextEditingController(text: '600000000');
  final _budgetSalaryCtrl = TextEditingController(text: '6000000');

  String _fxFrom = 'USD';
  String _fxTo = 'IDR';
  int _dependents = 0;
  DeviceIntegrityStatus? _integrity;

  static const Map<String, double> _usdRates = {
    'USD': 1.0,
    'IDR': 16200.0,
    'SGD': 1.34,
    'MYR': 4.45,
    'EUR': 0.92,
    'GBP': 0.79,
    'JPY': 154.0,
    'SAR': 3.75,
    'AED': 3.67,
    'AUD': 1.54,
    'CNY': 7.25,
    'KRW': 1380.0,
    'THB': 34.5,
  };

  final _idr = NumberFormat.currency(
    locale: 'id_ID',
    symbol: 'Rp ',
    decimalDigits: 0,
  );

  @override
  void initState() {
    super.initState();
    SecurityIntegrityService.check().then((value) {
      if (mounted) setState(() => _integrity = value);
    });
  }

  @override
  void dispose() {
    _goldPriceCtrl.dispose();
    _monthlyExpCtrl.dispose();
    _loanPrincipalCtrl.dispose();
    _loanRateCtrl.dispose();
    _loanYearsCtrl.dispose();
    _fxAmountCtrl.dispose();
    _splitTitleCtrl.dispose();
    _splitSubtotalCtrl.dispose();
    _splitPeopleCtrl.dispose();
    _splitTaxCtrl.dispose();
    _umkmRevenueCtrl.dispose();
    _budgetSalaryCtrl.dispose();
    super.dispose();
  }

  double _parseNum(String raw, {double fallback = 0}) {
    final cleaned = raw.replaceAll(RegExp(r'[^0-9.]'), '');
    return double.tryParse(cleaned) ?? fallback;
  }

  @override
  Widget build(BuildContext context) {
    final accounts = ref.watch(accountsProvider).valueOrNull ?? const [];
    final liquidCash = accounts
        .where((a) => !a.isArchived)
        .fold<double>(0, (sum, a) => sum + a.balance);

    final goldPrice = _parseNum(_goldPriceCtrl.text, fallback: 1550000);
    final nisab = goldPrice * 85;
    final wajibZakat = nisab > 0 && liquidCash >= nisab;
    final zakatAnnual = wajibZakat ? liquidCash * 0.025 : 0.0;

    final monthlyExp = _parseNum(_monthlyExpCtrl.text, fallback: 4500000);
    final efMonths = _dependents == 0 ? 6 : (_dependents <= 2 ? 9 : 12);
    final efTarget = monthlyExp * efMonths;
    final efPct = efTarget > 0 ? (liquidCash / efTarget).clamp(0.0, 1.0) : 0.0;

    final principal = _parseNum(_loanPrincipalCtrl.text, fallback: 350000000);
    final annualRate = _parseNum(_loanRateCtrl.text, fallback: 8.5) / 100 / 12;
    final months =
        math.max(1, _parseNum(_loanYearsCtrl.text, fallback: 15).round() * 12);
    final monthlyLoan = annualRate == 0
        ? principal / months
        : (principal * (annualRate * math.pow(1 + annualRate, months))) /
            (math.pow(1 + annualRate, months) - 1);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Alat Pintar & Keamanan'),
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 32),
        children: [
          // Device Integrity Card
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Icon(
                        _integrity?.hasRisk == true
                            ? Icons.gpp_maybe_rounded
                            : Icons.verified_user_rounded,
                        color: _integrity?.hasRisk == true
                            ? Colors.orange
                            : AppColors.primary,
                      ),
                      const SizedBox(width: 8),
                      const Expanded(
                        child: Text(
                          'Status Keamanan Perangkat',
                          style: TextStyle(
                            fontSize: 15,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  _statusRow(
                    'Anti-Screenshot & Screen Recording',
                    _integrity?.screenCaptureBlocked == true
                        ? 'Aktif'
                        : 'Standar',
                  ),
                  _statusRow(
                    'Anti-Tapjacking & Overlay Malware',
                    _integrity?.tapjackingProtected == true
                        ? 'Aktif'
                        : 'Standar',
                  ),
                  _statusRow(
                    'Pemeriksaan Root / Debugger',
                    _integrity == null
                        ? 'Memeriksa...'
                        : (_integrity!.hasRisk ? 'Berisiko!' : 'Aman'),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 14),

          // Zakat Maal Calculator
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Kalkulator Zakat Maal (2,5% · Nisab 85g Emas)',
                    style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    'Saldo likuid NUSARTA kamu: ${_idr.format(liquidCash)}',
                    style: TextStyle(fontSize: 12, color: AppColors.neutral),
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: _goldPriceCtrl,
                    keyboardType: TextInputType.number,
                    onChanged: (_) => setState(() {}),
                    decoration: const InputDecoration(
                      labelText: 'Harga Emas per Gram (Rp)',
                      border: OutlineInputBorder(),
                      isDense: true,
                    ),
                  ),
                  const SizedBox(height: 10),
                  Text(
                    wajibZakat
                        ? 'Wajib Zakat: ${_idr.format(zakatAnnual)} / tahun'
                        : 'Belum mencapai nisab (${_idr.format(nisab)})',
                    style: const TextStyle(
                      fontSize: 14,
                      fontWeight: FontWeight.w700,
                      color: AppColors.primary,
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 14),

          // Emergency Fund Calculator
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Perencana Dana Darurat',
                    style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800),
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: _monthlyExpCtrl,
                    keyboardType: TextInputType.number,
                    onChanged: (_) => setState(() {}),
                    decoration: const InputDecoration(
                      labelText: 'Pengeluaran Bulanan (Rp)',
                      border: OutlineInputBorder(),
                      isDense: true,
                    ),
                  ),
                  const SizedBox(height: 10),
                  DropdownButtonFormField<int>(
                    initialValue: _dependents,
                    decoration: const InputDecoration(
                      labelText: 'Jumlah Tanggungan',
                      border: OutlineInputBorder(),
                      isDense: true,
                    ),
                    items: const [
                      DropdownMenuItem(
                          value: 0, child: Text('0 Tanggungan (6 bulan)')),
                      DropdownMenuItem(
                          value: 1, child: Text('1–2 Tanggungan (9 bulan)')),
                      DropdownMenuItem(
                          value: 3, child: Text('3+ Tanggungan (12 bulan)')),
                    ],
                    onChanged: (v) => setState(() => _dependents = v ?? 0),
                  ),
                  const SizedBox(height: 10),
                  Text(
                    'Target ($efMonths bulan): ${_idr.format(efTarget)} '
                    '(${(efPct * 100).round()}% tercapai)',
                    style: const TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  const SizedBox(height: 6),
                  LinearProgressIndicator(value: efPct, minHeight: 8),
                ],
              ),
            ),
          ),
          const SizedBox(height: 14),

          // KPR / Loan Calculator
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Simulasi Cicilan / KPR (Anuitas)',
                    style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800),
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: _loanPrincipalCtrl,
                    keyboardType: TextInputType.number,
                    onChanged: (_) => setState(() {}),
                    decoration: const InputDecoration(
                      labelText: 'Pokok Pinjaman (Rp)',
                      border: OutlineInputBorder(),
                      isDense: true,
                    ),
                  ),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: _loanRateCtrl,
                          keyboardType: TextInputType.number,
                          onChanged: (_) => setState(() {}),
                          decoration: const InputDecoration(
                            labelText: 'Bunga % / Thn',
                            border: OutlineInputBorder(),
                            isDense: true,
                          ),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: TextField(
                          controller: _loanYearsCtrl,
                          keyboardType: TextInputType.number,
                          onChanged: (_) => setState(() {}),
                          decoration: const InputDecoration(
                            labelText: 'Tenor (Tahun)',
                            border: OutlineInputBorder(),
                            isDense: true,
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  Text(
                    'Estimasi Cicilan: ${_idr.format(monthlyLoan)} / bulan',
                    style: const TextStyle(
                      fontSize: 15,
                      fontWeight: FontWeight.w800,
                      color: AppColors.primary,
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 12),

          // Currency Converter Card
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Konversi Kurs Mata Uang',
                    style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800),
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: _fxAmountCtrl,
                    keyboardType: TextInputType.number,
                    onChanged: (_) => setState(() {}),
                    decoration: const InputDecoration(
                      labelText: 'Nominal',
                      border: OutlineInputBorder(),
                      isDense: true,
                    ),
                  ),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(
                        child: DropdownButtonFormField<String>(
                          key: ValueKey('fx-from-$_fxFrom'),
                          initialValue: _fxFrom,
                          decoration: const InputDecoration(
                            labelText: 'Dari',
                            border: OutlineInputBorder(),
                            isDense: true,
                          ),
                          items: _usdRates.keys
                              .map((c) => DropdownMenuItem(
                                    value: c,
                                    child: Text(c),
                                  ))
                              .toList(),
                          onChanged: (v) {
                            if (v != null) setState(() => _fxFrom = v);
                          },
                        ),
                      ),
                      IconButton(
                        icon: const Icon(Icons.swap_horiz_rounded),
                        onPressed: () {
                          setState(() {
                            final tmp = _fxFrom;
                            _fxFrom = _fxTo;
                            _fxTo = tmp;
                          });
                        },
                      ),
                      Expanded(
                        child: DropdownButtonFormField<String>(
                          key: ValueKey('fx-to-$_fxTo'),
                          initialValue: _fxTo,
                          decoration: const InputDecoration(
                            labelText: 'Ke',
                            border: OutlineInputBorder(),
                            isDense: true,
                          ),
                          items: _usdRates.keys
                              .map((c) => DropdownMenuItem(
                                    value: c,
                                    child: Text(c),
                                  ))
                              .toList(),
                          onChanged: (v) {
                            if (v != null) setState(() => _fxTo = v);
                          },
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  Builder(
                    builder: (_) {
                      final amt = _parseNum(_fxAmountCtrl.text, fallback: 0);
                      final rFrom = _usdRates[_fxFrom] ?? 1.0;
                      final rTo = _usdRates[_fxTo] ?? 1.0;
                      final converted = (amt / rFrom) * rTo;
                      return Text(
                        'Hasil: ${formatWorldMoney(converted, currencyOverride: _fxTo)}',
                        style: const TextStyle(
                          fontSize: 15,
                          fontWeight: FontWeight.w800,
                          color: AppColors.primary,
                        ),
                      );
                    },
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 12),

          // Split Bill + WhatsApp Card
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Patungan / Split Bill',
                    style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800),
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: _splitTitleCtrl,
                    onChanged: (_) => setState(() {}),
                    decoration: const InputDecoration(
                      labelText: 'Nama Acara / Tagihan',
                      border: OutlineInputBorder(),
                      isDense: true,
                    ),
                  ),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(
                        flex: 2,
                        child: TextField(
                          controller: _splitSubtotalCtrl,
                          keyboardType: TextInputType.number,
                          onChanged: (_) => setState(() {}),
                          decoration: const InputDecoration(
                            labelText: 'Total Tagihan',
                            border: OutlineInputBorder(),
                            isDense: true,
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: TextField(
                          controller: _splitTaxCtrl,
                          keyboardType: TextInputType.number,
                          onChanged: (_) => setState(() {}),
                          decoration: const InputDecoration(
                            labelText: 'Pajak %',
                            border: OutlineInputBorder(),
                            isDense: true,
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: TextField(
                          controller: _splitPeopleCtrl,
                          keyboardType: TextInputType.number,
                          onChanged: (_) => setState(() {}),
                          decoration: const InputDecoration(
                            labelText: 'Orang',
                            border: OutlineInputBorder(),
                            isDense: true,
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  Builder(
                    builder: (_) {
                      final sub = _parseNum(_splitSubtotalCtrl.text);
                      final tax = _parseNum(_splitTaxCtrl.text).clamp(0, 50);
                      final people = math.max(
                          1,
                          _parseNum(_splitPeopleCtrl.text, fallback: 2)
                              .round());
                      final grand = sub * (1 + tax / 100);
                      final perPerson = grand / people;
                      return Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Per Orang: ${_idr.format(perPerson)} (Total ${_idr.format(grand)})',
                            style: const TextStyle(
                              fontSize: 14,
                              fontWeight: FontWeight.w800,
                              color: AppColors.primary,
                            ),
                          ),
                          const SizedBox(height: 10),
                          FilledButton.icon(
                            onPressed: () async {
                              final msg =
                                  'Patungan ${_splitTitleCtrl.text.trim()}: Total ${_idr.format(grand)} dibagi $people orang = ${_idr.format(perPerson)}/orang.';
                              final uri = Uri.parse(
                                  'https://wa.me/?text=${Uri.encodeComponent(msg)}');
                              if (await canLaunchUrl(uri)) {
                                await launchUrl(uri,
                                    mode: LaunchMode.externalApplication);
                              }
                            },
                            icon: const Icon(Icons.share_rounded, size: 18),
                            label: const Text('Bagikan via WhatsApp'),
                          ),
                        ],
                      );
                    },
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 12),

          // 50/30/20 Budget & UMKM 0.5% Tax Card
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Alokasi Gaji 50/30/20 & Pajak UMKM (0,5%)',
                    style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800),
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: _budgetSalaryCtrl,
                    keyboardType: TextInputType.number,
                    onChanged: (_) => setState(() {}),
                    decoration: const InputDecoration(
                      labelText: 'Gaji Bulanan (Rp)',
                      border: OutlineInputBorder(),
                      isDense: true,
                    ),
                  ),
                  const SizedBox(height: 8),
                  Builder(
                    builder: (_) {
                      final sal = _parseNum(_budgetSalaryCtrl.text);
                      return Column(
                        children: [
                          _statusRow('Kebutuhan (50%)', _idr.format(sal * 0.5)),
                          _statusRow('Keinginan (30%)', _idr.format(sal * 0.3)),
                          _statusRow('Tabungan (20%)', _idr.format(sal * 0.2)),
                        ],
                      );
                    },
                  ),
                  const Divider(height: 24),
                  TextField(
                    controller: _umkmRevenueCtrl,
                    keyboardType: TextInputType.number,
                    onChanged: (_) => setState(() {}),
                    decoration: const InputDecoration(
                      labelText: 'Omzet UMKM Tahunan (Rp)',
                      border: OutlineInputBorder(),
                      isDense: true,
                    ),
                  ),
                  const SizedBox(height: 8),
                  Builder(
                    builder: (_) {
                      final rev = _parseNum(_umkmRevenueCtrl.text);
                      final taxable = math.max(0.0, rev - 500000000.0);
                      final tax = taxable * 0.005;
                      return _statusRow(
                        'Estimasi PPh Final 0,5%',
                        taxable <= 0
                            ? 'Rp 0 (Omzet ≤ 500 jt)'
                            : _idr.format(tax),
                      );
                    },
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _statusRow(String label, String value) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 3),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Flexible(child: Text(label, style: const TextStyle(fontSize: 12))),
          Text(
            value,
            style: const TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w700,
              color: AppColors.primary,
            ),
          ),
        ],
      ),
    );
  }
}

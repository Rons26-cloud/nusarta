import 'package:flutter/material.dart';

import '../core/theme/app_colors.dart';
import '../providers/locale_provider.dart';

/// Formats an amount in the active world currency and colors it by sign.
class AmountText extends StatelessWidget {
  const AmountText(
    this.amount, {
    super.key,
    this.showSign = false,
    this.isIncome,
    this.style,
    this.currencyCode,
  });

  final double amount;
  final bool showSign;
  final bool? isIncome;
  final TextStyle? style;
  final String? currencyCode;

  @override
  Widget build(BuildContext context) {
    final base = style ?? Theme.of(context).textTheme.bodyLarge!;
    final color = isIncome == null
        ? null
        : (isIncome! ? AppColors.income : AppColors.expense);

    final prefix =
        showSign ? (isIncome == false || amount < 0 ? '-' : '+') : '';
    final formatted = formatWorldMoney(
      amount.abs(),
      currencyOverride: currencyCode,
    );

    return Text(
      '$prefix$formatted',
      style: color == null ? base : base.copyWith(color: color),
    );
  }
}

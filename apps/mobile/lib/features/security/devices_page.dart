import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../../core/theme/app_colors.dart';
import '../../core/utils/labels.dart';
import '../../data/models/device.dart';
import '../../providers/finance_providers.dart';
import '../../widgets/empty_state.dart';

class DevicesPage extends ConsumerWidget {
  const DevicesPage({super.key});

  String _relative(DateTime time) {
    final diff = DateTime.now().difference(time.toLocal());
    if (diff.inDays >= 1) return '${diff.inDays} hari yang lalu';
    if (diff.inHours >= 1) return '${diff.inHours} jam yang lalu';
    if (diff.inMinutes >= 5) return '${diff.inMinutes} menit yang lalu';
    return 'Baru saja';
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final devices = ref.watch(devicesProvider);
    final deviceId = ref.watch(currentDeviceIdProvider);

    final currentId = deviceId.valueOrNull;

    return Scaffold(
      appBar: AppBar(title: const Text('Perangkat & Wilayah Login')),
      body: devices.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (_, __) => const Center(child: Text('Gagal memuat perangkat')),
        data: (list) {
          if (list.isEmpty) {
            return const EmptyState(
              icon: Icons.devices_other_outlined,
              title: 'Belum ada perangkat',
              message:
                  'Perangkat & wilayah akan tercatat saat kamu masuk aplikasi.',
            );
          }
          return ListView(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
            children: [
              for (var i = 0; i < list.length; i++)
                _buildDeviceTile(
                  context,
                  list[i],
                  currentId,
                  isFirstRegistered: list[i].firstAction == 'register' ||
                      (list[i].firstAction == null && i == list.length - 1),
                ),
              const SizedBox(height: 16),
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: Theme.of(context).colorScheme.surfaceContainerHighest,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Text(
                  'NUSARTA mencatat model perangkat dan wilayah jaringan '
                  'secara otomatis (tanpa GPS) setiap kali akunmu terdaftar '
                  'atau login di HP Android maupun Web-APK.',
                  style: Theme.of(context).textTheme.bodySmall,
                ),
              ),
            ],
          );
        },
      ),
    );
  }

  Widget _buildDeviceTile(
    BuildContext context,
    Device device,
    String? currentId, {
    required bool isFirstRegistered,
  }) {
    final isCurrent = device.deviceIdentifier == currentId;
    final firstSeen = DateFormat('d MMM yyyy, HH:mm', 'id_ID')
        .format(device.createdAt.toLocal());
    return Card(
      margin: const EdgeInsets.only(bottom: 10),
      child: ListTile(
        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
        leading: CircleAvatar(
          backgroundColor:
              isCurrent ? AppColors.primary : AppColors.primary.withAlpha(26),
          child: Icon(
            switch (device.platform) {
              DevicePlatform.android || DevicePlatform.ios => Icons.smartphone,
              DevicePlatform.web => Icons.language,
              DevicePlatform.other => Icons.devices_other,
            },
            color: isCurrent ? Colors.white : AppColors.brandEmerald,
          ),
        ),
        title: Wrap(
          spacing: 6,
          runSpacing: 4,
          crossAxisAlignment: WrapCrossAlignment.center,
          children: [
            Text(
              device.displayName,
              style: const TextStyle(fontWeight: FontWeight.w700),
            ),
            if (isCurrent)
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                decoration: BoxDecoration(
                  color: AppColors.income.withAlpha(31),
                  borderRadius: BorderRadius.circular(999),
                ),
                child: Text(
                  'Perangkat ini',
                  style: TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.w700,
                    color: AppColors.income,
                  ),
                ),
              ),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
              decoration: BoxDecoration(
                color: isFirstRegistered
                    ? AppColors.gold.withAlpha(45)
                    : AppColors.primary.withAlpha(20),
                borderRadius: BorderRadius.circular(999),
              ),
              child: Text(
                isFirstRegistered ? 'Daftar & Login' : 'Login',
                style: const TextStyle(
                  fontSize: 10.5,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
          ],
        ),
        subtitle: Padding(
          padding: const EdgeInsets.only(top: 6),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  const Icon(
                    Icons.location_on_outlined,
                    size: 14,
                    color: AppColors.brandEmerald,
                  ),
                  const SizedBox(width: 4),
                  Expanded(
                    child: Text(
                      device.resolvedRegion,
                      style: const TextStyle(fontWeight: FontWeight.w600),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 2),
              Text(
                '${devicePlatformLabel(device.platform)}'
                '${device.ipMasked == null ? '' : ' · IP ${device.ipMasked}'}'
                '${device.appVersion == null ? '' : ' · v${device.appVersion}'}',
                style: Theme.of(context).textTheme.bodySmall,
              ),
              Text(
                'Terakhir aktif ${_relative(device.lastSeenAt)} · '
                'Pertama: $firstSeen',
                style: Theme.of(context)
                    .textTheme
                    .bodySmall
                    ?.copyWith(color: AppColors.neutral),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

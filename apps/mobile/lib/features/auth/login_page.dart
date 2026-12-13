import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../../core/data/supabase_client.dart';
import '../../core/security/biometric_service.dart';
import '../../core/theme/app_colors.dart';
import '../../core/utils/auth_error.dart';
import '../../core/utils/email_validation.dart';
import '../../providers/auth_provider.dart';
import '../../widgets/nusarta_brand.dart';
import '../../widgets/nusarta_entry_scaffold.dart';

class LoginPage extends ConsumerStatefulWidget {
  const LoginPage({super.key});
  @override
  ConsumerState<LoginPage> createState() => _LoginPageState();
}

class _LoginPageState extends ConsumerState<LoginPage> {
  final _formKey = GlobalKey<FormState>();
  final _email = TextEditingController();
  final _password = TextEditingController();
  bool _obscure = true;
  bool _loading = false;
  String? _error;

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_loading || !_formKey.currentState!.validate()) return;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      await ref
          .read(authControllerProvider)
          .signInWithEmail(_email.text.trim(), _password.text);
      if (mounted) context.go('/');
    } catch (e) {
      if (mounted) setState(() => _error = authErrorMessage(e));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _forgotPassword() async {
    if (kDebugMode) debugPrint('FORGOT_PASSWORD_TAPPED');
    FocusScope.of(context).unfocus();
    if (kDebugMode) debugPrint('FORGOT_PASSWORD_NAVIGATE_START');
    await context.push('/forgot-password', extra: _email.text.trim());
  }

  Future<void> _signInWithBiometric() async {
    if (_loading) return;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final hasSession = SupabaseConfig.isInitialized &&
          SupabaseConfig.client.auth.currentSession != null;
      if (!hasSession) {
        setState(
          () => _error = 'Masuk dengan email atau Google dulu sekali untuk '
              'mengaktifkan masuk cepat Wajah / Sidik Jari.',
        );
        return;
      }
      final ok = await BiometricService.authenticateForLogin();
      if (ok && mounted) {
        context.go('/');
      } else if (mounted) {
        setState(
          () => _error = 'Verifikasi wajah / sidik jari dibatalkan.',
        );
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _signInWithGoogle() async {
    if (_loading) return;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final launched =
          await ref.read(authControllerProvider).signInWithGoogle();
      if (!launched && mounted) {
        setState(() => _error = 'Tidak dapat membuka halaman masuk Google.');
      }
    } catch (e) {
      if (mounted) {
        final msg = e.toString().toLowerCase();
        setState(() {
          _error = msg.contains('provider is not enabled')
              ? 'Provider Google belum diaktifkan di Supabase Auth.'
              : authErrorMessage(e);
        });
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    ref.listen<AsyncValue<AuthState>>(authStateProvider, (_, next) {
      if (next.valueOrNull?.session != null && mounted) context.go('/');
    });
    return _buildBody(context);
  }

  Widget _buildBody(BuildContext context) => NusartaEntryScaffold(
        artworkAsset: 'assets/brand/login_defoult.png',
        title: 'Selamat Datang Kembali',
        subtitle: 'Masuk untuk melanjutkan mengelola keuanganmu.',
        footerFraction: .17,
        onBack: () => context.go('/welcome'),
        child: Form(
          key: _formKey,
          child:
              Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            NusartaTextField(
                controller: _email,
                label: 'Email',
                icon: Icons.mail_outline,
                keyboardType: TextInputType.emailAddress,
                textInputAction: TextInputAction.next,
                validator: (v) => v != null && isValidEmail(v)
                    ? null
                    : 'Masukkan email valid'),
            const SizedBox(height: 14),
            NusartaTextField(
                controller: _password,
                label: 'Kata Sandi',
                icon: Icons.lock_outline,
                obscureText: _obscure,
                textInputAction: TextInputAction.done,
                onFieldSubmitted: (_) => _submit(),
                suffixIcon: IconButton(
                    icon: Icon(
                        _obscure ? Icons.visibility_off : Icons.visibility),
                    onPressed: () => setState(() => _obscure = !_obscure)),
                validator: (v) =>
                    v != null && v.length >= 6 ? null : 'Minimal 6 karakter'),
            Align(
                alignment: Alignment.centerRight,
                child: TextButton(
                    onPressed: _loading ? null : _forgotPassword,
                    child: const Text('Lupa kata sandi?'))),
            if (_error != null)
              Container(
                  margin: const EdgeInsets.only(bottom: 14),
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                      color: AppColors.expense.withValues(alpha: .08),
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(
                          color: AppColors.expense.withValues(alpha: .25))),
                  child: Row(children: [
                    Icon(Icons.error_outline,
                        color: AppColors.expense, size: 20),
                    const SizedBox(width: 8),
                    Expanded(
                        child: Text(_error!,
                            style: TextStyle(color: AppColors.expense)))
                  ])),
            NusartaPrimaryButton(
                label: 'Masuk',
                onPressed: _loading ? null : _submit,
                loading: _loading),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(child: Divider(color: AppColors.border)),
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 10),
                  child: Text(
                    'atau',
                    style: TextStyle(
                      color: AppColors.textSecondary,
                      fontSize: 12,
                    ),
                  ),
                ),
                Expanded(child: Divider(color: AppColors.border)),
              ],
            ),
            const SizedBox(height: 12),
            OutlinedButton.icon(
              onPressed: _loading ? null : _signInWithBiometric,
              icon: const Icon(Icons.face_retouching_natural_rounded, size: 20),
              label: const Text(
                'Masuk dengan Biometrik',
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
              style: OutlinedButton.styleFrom(
                minimumSize: const Size.fromHeight(48),
              ),
            ),
            const SizedBox(height: 10),
            OutlinedButton(
              onPressed: _loading ? null : _signInWithGoogle,
              style: OutlinedButton.styleFrom(
                backgroundColor: Colors.white,
                foregroundColor: const Color(0xFF1F1F1F),
                side: const BorderSide(color: Color(0xFF747775)),
                minimumSize: const Size.fromHeight(48),
              ),
              child: SizedBox(
                width: double.infinity,
                height: 24,
                child: Stack(
                  alignment: Alignment.center,
                  children: [
                    Align(
                      alignment: Alignment.centerLeft,
                      child: Image.asset(
                        'assets/brand/google_g.png',
                        key: const Key('google-sign-in-logo'),
                        width: 22,
                        height: 22,
                        fit: BoxFit.contain,
                      ),
                    ),
                    const Align(
                      alignment: Alignment.center,
                      child: Text('Masuk dengan Google'),
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 14),
            Center(
                child: Wrap(
                    alignment: WrapAlignment.center,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    children: [
                  Text(
                    'Belum punya akun? ',
                    style: TextStyle(color: AppColors.textSecondary),
                  ),
                  TextButton(
                      onPressed:
                          _loading ? null : () => context.push('/register'),
                      child: const Text('Daftar'))
                ])),
            const SizedBox(height: 14),
            const Row(
              mainAxisAlignment: MainAxisAlignment.spaceEvenly,
              children: [
                _LoginTrustBadge(
                  icon: Icons.verified_user_outlined,
                  label: 'Aman\nTerenkripsi',
                ),
                _LoginTrustBadge(
                  icon: Icons.bar_chart_rounded,
                  label: 'Mudah\nDipantau',
                ),
                _LoginTrustBadge(
                  icon: Icons.eco_outlined,
                  label: 'Untuk Masa\nDepanmu',
                ),
              ],
            ),
          ]),
        ),
      );
}

class _LoginTrustBadge extends StatelessWidget {
  const _LoginTrustBadge({required this.icon, required this.label});
  final IconData icon;
  final String label;

  @override
  Widget build(BuildContext context) => Column(
        children: [
          CircleAvatar(
            radius: 17,
            backgroundColor: AppColors.primary.withAlpha(20),
            child: Icon(icon, size: 17, color: AppColors.brandEmerald),
          ),
          const SizedBox(height: 5),
          Text(
            label,
            textAlign: TextAlign.center,
            style: TextStyle(
              fontSize: 10.5,
              height: 1.25,
              fontWeight: FontWeight.w600,
              color: AppColors.textSecondary,
            ),
          ),
        ],
      );
}

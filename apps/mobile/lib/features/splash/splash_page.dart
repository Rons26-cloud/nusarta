import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import '../../core/data/supabase_client.dart';

const splashBackground = Color(0xff042a20);
const _splashMessages = <String>[
  'Memuat ruang kerja NUSARTA...',
  'Menyelaraskan saldo & akun keuanganmu...',
  'Memeriksa perlindungan keamanan sesi...',
  'Hampir siap, keuanganmu dalam kendalimu...',
];
const splashSystemUi = SystemUiOverlayStyle(
  statusBarColor: Colors.transparent,
  systemNavigationBarColor: Colors.transparent,
  statusBarIconBrightness: Brightness.light,
  systemStatusBarContrastEnforced: false,
  systemNavigationBarContrastEnforced: false,
  systemNavigationBarIconBrightness: Brightness.light,
  systemNavigationBarDividerColor: Colors.transparent,
);

class SplashPage extends StatefulWidget {
  const SplashPage({super.key, this.autoContinue = true});
  final bool autoContinue;

  @override
  State<SplashPage> createState() => _SplashPageState();
}

class _SplashPageState extends State<SplashPage> {
  bool _continueScheduled = false;
  bool _artworkLoading = false;
  int _messageIndex = 0;

  @override
  void initState() {
    super.initState();
    SystemChrome.setSystemUIOverlayStyle(splashSystemUi);
    SystemChrome.setEnabledSystemUIMode(SystemUiMode.edgeToEdge);
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_artworkLoading) return;
    _artworkLoading = true;
    SupabaseConfig.log('STARTUP_4_AUTH_STATE_READY');
    precacheImage(const AssetImage('assets/brand/splash_screen.png'), context)
        .then((_) => _onArtworkFrame())
        .onError((_, __) => _onArtworkFrame());
  }

  void _onArtworkFrame() {
    if (!mounted || !widget.autoContinue || _continueScheduled) return;
    _continueScheduled = true;
    // Decode and paint the artwork before starting its visible display time.
    WidgetsBinding.instance.addPostFrameCallback((_) async {
      if (mounted) _continue();
    });
    WidgetsBinding.instance.ensureVisualUpdate();
  }

  Future<void> _continue() async {
    SupabaseConfig.log('STARTUP_2_RUNAPP');
    try {
      await SupabaseConfig.initialize().timeout(const Duration(seconds: 10));
      SupabaseConfig.log('STARTUP_3_SUPABASE_READY');
    } catch (_) {
      SupabaseConfig.log(
          'initialization failed; continuing to recoverable route');
    }
    for (var i = 1; i < _splashMessages.length; i++) {
      await Future<void>.delayed(const Duration(milliseconds: 340));
      if (!mounted) return;
      setState(() => _messageIndex = i);
    }
    await Future<void>.delayed(const Duration(milliseconds: 180));
    SupabaseConfig.log('STARTUP_6_ROUTER_READY');
    if (mounted) context.go('/');
  }

  @override
  Widget build(BuildContext context) => AnnotatedRegion<SystemUiOverlayStyle>(
        value: splashSystemUi,
        child: Scaffold(
          backgroundColor: splashBackground,
          body: Stack(
            fit: StackFit.expand,
            children: [
              Image.asset(
                'assets/brand/splash_screen.png',
                // The native Android splash is icon-only; the complete approved
                // composition is rendered here as the first Flutter frame.
                // Cover preserves the artwork's aspect ratio while filling the
                // viewport, avoiding a small letterboxed image after launch.
                fit: BoxFit.cover,
                alignment: Alignment.center,
                frameBuilder: (context, child, frame, wasSynchronouslyLoaded) {
                  if (frame != null || wasSynchronouslyLoaded) {
                    _onArtworkFrame();
                  }
                  return child;
                },
                semanticLabel: 'NUSARTA. Keuanganmu, Dalam Kendalimu. '
                    'Dari Nusantara, untuk masa depan yang lebih baik.',
              ),
              Positioned(
                left: 24,
                right: 24,
                bottom: MediaQuery.sizeOf(context).height * 0.125,
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    ClipRRect(
                      borderRadius: BorderRadius.circular(99),
                      child: SizedBox(
                        width: 156,
                        height: 3.5,
                        child: TweenAnimationBuilder<double>(
                          tween: Tween<double>(
                            begin: 0.12,
                            end: widget.autoContinue ? 1.0 : 0.45,
                          ),
                          duration: const Duration(milliseconds: 1150),
                          curve: Curves.easeInOut,
                          builder: (context, value, _) =>
                              LinearProgressIndicator(
                            value: value,
                            backgroundColor:
                                Colors.white.withValues(alpha: 0.16),
                            valueColor: const AlwaysStoppedAnimation<Color>(
                              Color(0xFFF1C75B),
                            ),
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(height: 10),
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 14,
                        vertical: 6,
                      ),
                      decoration: BoxDecoration(
                        color: const Color(0xBF032219),
                        borderRadius: BorderRadius.circular(99),
                        border: Border.all(
                          color: const Color(0x40F1C75B),
                        ),
                      ),
                      child: AnimatedSwitcher(
                        duration: const Duration(milliseconds: 260),
                        transitionBuilder: (child, anim) => FadeTransition(
                          opacity: anim,
                          child: SlideTransition(
                            position: Tween<Offset>(
                              begin: const Offset(0, 0.25),
                              end: Offset.zero,
                            ).animate(anim),
                            child: child,
                          ),
                        ),
                        child: Text(
                          _splashMessages[_messageIndex],
                          key: ValueKey<int>(_messageIndex),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          textAlign: TextAlign.center,
                          style: const TextStyle(
                            color: Color(0xFFF4E7C0),
                            fontSize: 12,
                            fontWeight: FontWeight.w500,
                            letterSpacing: 0.2,
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      );
}

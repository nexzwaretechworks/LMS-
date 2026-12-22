import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowRight,
  BookOpen,
  Check,
  Circle,
  Eye,
  EyeOff,
  GraduationCap,
  Lightbulb,
  LockKeyhole,
  Mail,
  PenTool,
  School,
  ShieldCheck,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';
import { forwardRef, useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { FormField } from '@/components/forms/FormField';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/controls';
import { useMutation } from '@/hooks/useMutation';
import { useAuth } from '@/store/auth';
import type { Session } from '@/types';
import { cn } from '@/utils/cn';
import { emailField, PASSWORD_RULES } from '@/utils/validation';
import { signInLocally } from './service';

/** Only paths inside this app are followed after sign-in. */
const safePath = (value: unknown) =>
  typeof value === 'string' && /^\/(?![/\\])[^\s\\]*$/.test(value) ? value : '/dashboard';

export function LoginPage() {
  const session = useAuth((s) => s.session);
  const signIn = useAuth((s) => s.signIn);
  const location = useLocation();
  const navigate = useNavigate();
  const target = safePath((location.state as { from?: string } | null)?.from);

  useEffect(() => {
    document.title = 'Sign in · ALS Super Admin';
  }, []);

  if (session) return <Navigate to={target} replace />;

  const enter = (next: Session) => {
    signIn(next, false);
    navigate(target, { replace: true });
  };

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-bg [@media(min-width:768px)_and_(min-height:520px)]:flex-row">
      <header className="on-navy relative shrink-0 overflow-hidden bg-gradient-to-br from-navy-start via-navy to-navy-deep px-5 pb-8 pt-4 text-white [@media(min-width:768px)_and_(min-height:520px)]:hidden">
        <Waves className="absolute inset-x-0 bottom-0 h-12 w-full" />
        <div className="relative flex items-center gap-2.5">
          <span className="rounded-xl bg-white p-1 shadow-pop">
            <img src="/brand/als-mark.png" alt="ALS" className="size-10" />
          </span>
          <span className="min-w-0">
            <span className="block font-heading text-[15px] font-semibold leading-tight">
              Athena Learning Solutions
            </span>
            <span className="block text-[13px] text-[#C9D8F2]">Super Admin console</span>
          </span>
          <img
            src="/brand/hedgehog.png"
            alt=""
            className="-mb-6 ml-auto w-[52px] shrink-0 drop-shadow-[0_10px_16px_rgb(0_0_0/0.35)] sm:w-[64px]"
          />
        </div>
      </header>

      <section
        aria-label="About ALS"
        className="on-navy relative hidden overflow-hidden bg-gradient-to-br from-navy-start via-navy to-navy-deep text-white md:w-[46%] lg:w-[51.4%] [@media(min-width:768px)_and_(min-height:520px)]:flex [@media(min-width:768px)_and_(min-height:520px)]:flex-col"
      >
        <LeftPanelDecor />
        <div className="relative flex min-h-0 flex-1 flex-col px-10 py-[clamp(20px,4.5vh,48px)] lg:px-16">
          <div className="flex flex-wrap items-center gap-4">
            <div className="rounded-2xl bg-white p-[clamp(8px,1.4vh,12px)] shadow-[0_16px_36px_rgb(0_0_0/0.28)] ring-4 ring-white/15">
              <img
                src="/brand/als-logo.png"
                alt="ALS, Athena Learning Solutions"
                width={112}
                height={93}
                className="h-[clamp(56px,9vh,93px)] w-auto"
              />
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-[13px] font-medium text-white backdrop-blur-md">
              <ShieldCheck className="size-4 text-accent" aria-hidden />
              Super Admin Console
            </span>
          </div>

          <div className="mt-[clamp(16px,5vh,56px)] max-w-[480px]">
            <p className="font-heading text-[34px] font-semibold leading-[1.1] tracking-tight lg:text-[clamp(32px,5.2vh,46px)]">
              One sign-in for{' '}
              <span className="bg-gradient-to-r from-[#FFD27A] to-accent bg-clip-text text-transparent">
                every ALS role
              </span>
            </p>
            <span
              aria-hidden
              className="mt-[clamp(12px,2.2vh,20px)] block h-1 w-16 rounded-full bg-gradient-to-r from-accent to-[#FFD27A]"
            />
            <p className="mt-[clamp(12px,2.2vh,20px)] text-base leading-relaxed text-[#DCE7F8] lg:text-[17px]">
              Super Admins manage schools, creators, curriculum and packages for the whole platform.
            </p>
          </div>

          <div className="mt-auto flex items-end justify-between gap-6 pt-[clamp(12px,3vh,40px)]">
            <ul className="hidden space-y-3 pb-[clamp(40px,9vh,96px)] lg:block">
              {HIGHLIGHTS.map(({ icon: Icon, label }) => (
                <li
                  key={label}
                  className="flex items-center gap-3 whitespace-nowrap text-[15px] text-[#E6EEFB]"
                >
                  <span className="grid size-9 place-items-center rounded-xl border border-white/15 bg-white/10 backdrop-blur-md">
                    <Icon className="size-[18px] text-accent" aria-hidden />
                  </span>
                  {label}
                </li>
              ))}
            </ul>
            <div className="relative mx-auto shrink-0 lg:mx-0">
              <span
                aria-hidden
                className="absolute inset-x-0 top-[12%] mx-auto aspect-square w-[85%] rounded-full bg-primary/50 blur-3xl"
              />
              <span
                aria-hidden
                className="absolute inset-x-0 top-[18%] mx-auto aspect-square w-[78%] rounded-full border border-accent/30"
              />
              <span
                aria-hidden
                className="absolute inset-x-6 -bottom-1 h-6 rounded-[50%] bg-[#030B24]/50 blur-md"
              />
              <img
                src="/brand/hedgehog.png"
                alt=""
                className="relative h-[clamp(120px,34vh,274px)] w-auto animate-[als-float_6s_ease-in-out_infinite] drop-shadow-[0_22px_34px_rgb(0_0_0/0.4)] lg:h-[clamp(140px,40vh,316px)]"
              />
            </div>
          </div>
        </div>
      </section>

      <main className="relative flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden px-4 py-[clamp(8px,3vh,48px)] sm:px-6 md:px-8">
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          <span className="absolute -right-32 -top-32 size-[420px] rounded-full bg-primary/10 blur-3xl" />
          <span className="absolute -bottom-32 -left-24 size-[360px] rounded-full bg-accent/10 blur-3xl" />
          <span className="absolute inset-0 bg-[radial-gradient(rgb(var(--navy)/0.07)_1px,transparent_1.5px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]" />
        </div>
        <div className="relative m-auto w-full max-w-[520px] duration-500 animate-in fade-in slide-in-from-bottom-4">
          <div className="relative overflow-hidden rounded-[24px] border border-white bg-white/90 px-6 py-[clamp(16px,4.5vh,48px)] shadow-[0_32px_80px_-24px_rgb(13_27_62/0.28),0_8px_24px_-12px_rgb(13_27_62/0.12)] ring-1 ring-line/80 backdrop-blur-xl sm:px-10 lg:px-12">
            <span
              aria-hidden
              className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-navy-start via-primary to-accent"
            />
            <SignIn onSession={enter} />
          </div>
          <p className="mt-[clamp(8px,2.5vh,24px)] text-center text-[13px] text-muted [@media(max-height:720px)]:mt-2">
            © {new Date().getFullYear()} Athena Learning Solutions
          </p>
        </div>
      </main>
    </div>
  );
}

const HIGHLIGHTS = [
  { icon: School, label: 'Schools and plans' },
  { icon: PenTool, label: 'Content creators' },
  { icon: BookOpen, label: 'Curriculum and packages' },
];

/** Curved waves along the bottom of the navy panel, with a golden accent line. */
function Waves({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 800 160" preserveAspectRatio="none" className={className}>
      <path d="M0 70 C 160 10 320 130 480 80 S 720 30 800 60 V160 H0 Z" fill="rgb(22 80 216 / 0.35)" />
      <path d="M0 110 C 180 60 340 150 520 110 S 720 80 800 100 V160 H0 Z" fill="rgb(10 42 107 / 0.7)" />
      <path
        d="M0 92 C 170 38 330 142 500 96 S 720 52 800 78"
        fill="none"
        stroke="rgb(243 156 18 / 0.8)"
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

function LeftPanelDecor() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <span className="absolute -right-32 -top-32 size-[460px] rounded-full bg-primary/40 blur-3xl" />
      <span className="absolute -bottom-40 -left-32 size-[420px] rounded-full bg-accent/15 blur-3xl" />
      <span className="absolute inset-0 bg-[radial-gradient(rgb(255_255_255/0.09)_1px,transparent_1.5px)] [background-size:24px_24px] [mask-image:linear-gradient(to_bottom,black,transparent_70%)]" />
      <svg viewBox="0 0 200 200" className="absolute -right-16 top-20 size-64 opacity-60">
        <circle
          cx="100"
          cy="100"
          r="90"
          fill="none"
          stroke="rgb(243 156 18 / 0.5)"
          strokeWidth="1"
          strokeDasharray="160 400"
        />
        <circle cx="100" cy="100" r="70" fill="none" stroke="rgb(255 255 255 / 0.15)" strokeWidth="1" />
      </svg>
      <GraduationCap className="absolute right-[14%] top-[9%] size-9 -rotate-12 text-white/10" />
      <Lightbulb className="absolute right-[38%] top-[34%] size-7 rotate-12 text-accent/25" />
      <BookOpen className="absolute bottom-[34%] left-[6%] size-8 -rotate-6 text-white/10" />
      <Sparkles className="absolute right-[8%] top-[46%] size-6 text-accent/30" />
      <Waves className="absolute inset-x-0 bottom-0 h-40 w-full" />
    </div>
  );
}

function Title({ text, children }: { text: string; children: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <div className="mb-[clamp(12px,3.5vh,32px)]">
      <span className="mb-5 grid size-12 place-items-center rounded-2xl bg-gradient-to-br from-primary to-navy-deep text-white shadow-[0_10px_24px_-8px_rgb(22_80_216/0.6)] [@media(max-height:720px)]:mb-2.5 [@media(max-height:720px)]:size-9">
        <LockKeyhole className="size-[22px]" aria-hidden />
      </span>
      <h1
        ref={ref}
        tabIndex={-1}
        className="text-[26px] leading-tight tracking-tight outline-none sm:text-[30px]"
      >
        {text}
      </h1>
      <p className="mt-2 text-[15px] text-muted sm:text-base">{children}</p>
    </div>
  );
}

const fieldStyle =
  'h-[clamp(44px,6.6vh,54px)] rounded-xl border-control/80 bg-subtle pl-12 pr-4 text-base shadow-[inset_0_1px_2px_rgb(13_27_62/0.04)] transition-[border-color,box-shadow,background-color] hover:border-primary/40 focus-visible:border-primary focus-visible:bg-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15 aria-[invalid=true]:focus-visible:ring-error/15';

function FieldIcon({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <Icon
      aria-hidden
      className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted transition-colors duration-hover group-focus-within:text-primary"
    />
  );
}

const PasswordInput = forwardRef<HTMLInputElement, Omit<ComponentProps<typeof Input>, 'ref'>>(
  ({ className, ...props }, ref) => {
    const [shown, setShown] = useState(false);
    const Icon = shown ? EyeOff : Eye;
    return (
      <span className="group relative block">
        <FieldIcon icon={LockKeyhole} />
        <Input ref={ref} {...props} type={shown ? 'text' : 'password'} className={cn(className, 'pr-14')} />
        <button
          type="button"
          aria-label={shown ? 'Hide password' : 'Show password'}
          aria-pressed={shown}
          className="absolute inset-y-0 right-1.5 my-auto grid size-10 place-items-center rounded-lg text-muted transition-colors duration-hover hover:bg-info-soft hover:text-primary"
          onClick={() => setShown(!shown)}
        >
          <Icon className="size-5" aria-hidden />
        </button>
      </span>
    );
  },
);
PasswordInput.displayName = 'PasswordInput';

const signInSchema = z.object({
  email: emailField('email ID'),
  password: z.string().min(1, 'Enter your password.'),
});

function SignIn({ onSession }: { onSession: (s: Session) => void }) {
  const form = useForm({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: '', password: '' },
  });
  const { errors } = form.formState;
  // Frontend-only: no request is sent and no credentials are compared (see signInLocally).
  const submit = useMutation(signInLocally, { inlineError: true, onSuccess: onSession });

  return (
    <>
      <Title text="Admin Login">Welcome back. Sign in to the ALS Super Admin console.</Title>
      <form
        noValidate
        className="space-y-[clamp(12px,2.2vh,24px)]"
        onSubmit={form.handleSubmit((v) => submit.run(v.email, v.password))}
      >
        <FormField label="Email ID" error={errors.email?.message}>
          {(f) => (
            <span className="group relative block">
              <FieldIcon icon={Mail} />
              <Input
                {...f}
                {...form.register('email')}
                inputMode="email"
                placeholder="you@als.demo"
                autoComplete="username"
                spellCheck={false}
                className={fieldStyle}
              />
            </span>
          )}
        </FormField>
        <FormField label="Password" error={errors.password?.message}>
          {(f) => (
            <PasswordInput
              {...f}
              {...form.register('password')}
              placeholder="Enter your password"
              autoComplete="current-password"
              className={fieldStyle}
            />
          )}
        </FormField>
        <div className="pt-1">
          <Button
            type="submit"
            className="group relative h-[clamp(46px,7vh,58px)] w-full overflow-hidden rounded-xl border-0 bg-gradient-to-r from-navy-start to-primary text-base font-semibold tracking-wide shadow-[0_16px_32px_-12px_rgb(22_80_216/0.65)] transition-[transform,box-shadow] duration-200 enabled:hover:-translate-y-0.5 enabled:hover:shadow-[0_22px_40px_-14px_rgb(22_80_216/0.75)] enabled:active:translate-y-0"
            loading={submit.pending}
          >
            <span
              aria-hidden
              className="absolute inset-0 bg-gradient-to-r from-white/0 via-white/15 to-white/0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
            />
            <span
              aria-hidden
              className="absolute inset-x-0 bottom-0 h-[3px] bg-gradient-to-r from-transparent via-accent to-[#FFD27A]"
            />
            <span className="relative">Login</span>
            <span
              aria-hidden
              className="relative grid size-7 place-items-center rounded-full bg-gradient-to-br from-[#FFC14D] to-accent shadow-[0_4px_10px_rgb(243_156_18/0.45)] transition-transform duration-200 group-hover:translate-x-1"
            >
              <ArrowRight className="size-4 text-navy-deep" strokeWidth={2.5} />
            </span>
          </Button>
        </div>
      </form>
    </>
  );
}

export function PasswordRules({ value }: { value: string }) {
  return (
    <ul aria-label="Password rules" className="space-y-1 text-[13px]">
      {PASSWORD_RULES.map((rule) => {
        const ok = rule.test(value);
        const Icon = ok ? Check : Circle;
        return (
          <li key={rule.id} className={cn('flex items-center gap-2', ok ? 'text-success' : 'text-muted')}>
            <Icon className={ok ? 'size-3.5' : 'mx-0.5 size-2.5'} strokeWidth={ok ? 3 : 2} aria-hidden />
            {rule.label}
            <span className="sr-only">{ok ? '(met)' : '(not met)'}</span>
          </li>
        );
      })}
    </ul>
  );
}

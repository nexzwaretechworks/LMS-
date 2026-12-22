import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Eye,
  EyeOff,
  Gamepad2,
  GraduationCap,
  Lightbulb,
  ListChecks,
  Loader2,
  LockKeyhole,
  Mail,
  PenTool,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';
import { forwardRef, useEffect, useId, useRef, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { useSession } from '@/store/session';
import type { PublicCreator } from '@/types';
import { cn } from '@/utils/cn';
import { signInLocally } from './service';

/*
 * Same design as the ALS Super Admin login page. The Super Admin app uses 480px / 1200px breakpoints
 * and two extra colour tokens; they are written here as arbitrary values so the shared theme is untouched:
 *   sm → min-[480px]   lg → min-[1200px]   control → #C9D4EA   subtle → #F7F9FD
 */
/** Only paths inside this app are followed after sign-in. */
const safePath = (value: unknown) =>
  typeof value === 'string' && value !== '/login' && /^\/(?![/\\])[^\s\\]*$/.test(value) ? value : '/dashboard';

export default function LoginPage() {
  const creator = useSession((s) => s.creator);
  const signIn = useSession((s) => s.signIn);
  const location = useLocation();
  const navigate = useNavigate();
  const target = safePath((location.state as { from?: string } | null)?.from);

  useEffect(() => {
    document.title = 'Sign in · ALS Content Creator';
  }, []);

  if (creator) return <Navigate to={target} replace />;

  const enter = (next: PublicCreator) => {
    signIn(next, false);
    navigate(target, { replace: true });
  };

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-bg [@media(min-width:768px)_and_(min-height:520px)]:flex-row">
      {/* Compact brand bar for phones and short screens */}
      <header className="relative shrink-0 overflow-hidden bg-gradient-to-br from-navy-start via-navy to-navy-deep px-5 pb-8 pt-4 text-white [@media(min-width:768px)_and_(min-height:520px)]:hidden">
        <Waves className="absolute inset-x-0 bottom-0 h-12 w-full" />
        <div className="relative flex items-center gap-2.5">
          <span className="rounded-xl bg-white p-1 shadow-pop">
            <img src="/brand/als-mark.png" alt="ALS" className="size-10" />
          </span>
          <span className="min-w-0">
            <span className="block font-heading text-[15px] font-semibold leading-tight">Athena Learning Solutions</span>
            <span className="block text-[13px] text-[#C9D8F2]">Content Creator studio</span>
          </span>
          <img
            src="/brand/mascot.png"
            alt=""
            draggable={false}
            className="-mb-6 ml-auto w-[52px] shrink-0 select-none drop-shadow-[0_10px_16px_rgb(0_0_0/0.35)] min-[480px]:w-[64px]"
          />
        </div>
      </header>

      {/* Left brand panel */}
      <section
        aria-label="About ALS"
        className="relative hidden overflow-hidden bg-gradient-to-br from-navy-start via-navy to-navy-deep text-white md:w-[46%] min-[1200px]:w-[51.4%] [@media(min-width:768px)_and_(min-height:520px)]:flex [@media(min-width:768px)_and_(min-height:520px)]:flex-col"
      >
        <LeftPanelDecor />
        <div className="relative flex min-h-0 flex-1 flex-col px-10 py-[clamp(20px,4.5vh,48px)] min-[1200px]:px-16">
          <div className="flex flex-wrap items-center gap-4">
            <div className="rounded-2xl bg-white p-[clamp(8px,1.4vh,12px)] shadow-[0_16px_36px_rgb(0_0_0/0.28)] ring-4 ring-white/15">
              <img src="/brand/als-logo.png" alt="ALS, Athena Learning Solutions" width={112} height={93} className="h-[clamp(56px,9vh,93px)] w-auto" />
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-[13px] font-medium text-white backdrop-blur-md">
              <PenTool className="size-4 text-accent" aria-hidden />
              Content Creator Studio
            </span>
          </div>

          <div className="mt-[clamp(16px,5vh,56px)] max-w-[480px]">
            <p className="font-heading text-[34px] font-semibold leading-[1.1] tracking-tight min-[1200px]:text-[clamp(32px,5.2vh,46px)]">
              Create lessons{' '}
              <span className="bg-gradient-to-r from-[#FFD27A] to-accent bg-clip-text text-transparent">young minds love</span>
            </p>
            <span aria-hidden className="mt-[clamp(12px,2.2vh,20px)] block h-1 w-16 rounded-full bg-gradient-to-r from-accent to-[#FFD27A]" />
            <p className="mt-[clamp(12px,2.2vh,20px)] text-base leading-relaxed text-[#DCE7F8] min-[1200px]:text-[17px]">
              Content Creators build courses, lessons, games and quizzes for the curriculum the Super Admin allocates to them.
            </p>
          </div>

          <div className="mt-auto flex items-end justify-between gap-6 pt-[clamp(12px,3vh,40px)]">
            <ul className="hidden space-y-3 pb-[clamp(40px,9vh,96px)] min-[1200px]:block">
              {HIGHLIGHTS.map(({ icon: Icon, label }) => (
                <li key={label} className="flex items-center gap-3 whitespace-nowrap text-[15px] text-[#E6EEFB]">
                  <span className="grid size-9 place-items-center rounded-xl border border-white/15 bg-white/10 backdrop-blur-md">
                    <Icon className="size-[18px] text-accent" aria-hidden />
                  </span>
                  {label}
                </li>
              ))}
            </ul>
            <div className="relative mx-auto shrink-0 min-[1200px]:mx-0">
              <span aria-hidden className="absolute inset-x-0 top-[12%] mx-auto aspect-square w-[85%] rounded-full bg-primary/50 blur-3xl" />
              <span aria-hidden className="absolute inset-x-0 top-[18%] mx-auto aspect-square w-[78%] rounded-full border border-accent/30" />
              <span aria-hidden className="absolute inset-x-6 -bottom-1 h-6 rounded-[50%] bg-[#030B24]/50 blur-md" />
              <img
                src="/brand/mascot.png"
                alt=""
                draggable={false}
                className="relative h-[clamp(120px,34vh,274px)] w-auto select-none animate-[als-float_6s_ease-in-out_infinite] drop-shadow-[0_22px_34px_rgb(0_0_0/0.4)] min-[1200px]:h-[clamp(140px,40vh,316px)]"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Sign-in card */}
      <main className="relative flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden px-4 py-[clamp(8px,3vh,48px)] min-[480px]:px-6 md:px-8">
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          <span className="absolute -right-32 -top-32 size-[420px] rounded-full bg-primary/10 blur-3xl" />
          <span className="absolute -bottom-32 -left-24 size-[360px] rounded-full bg-accent/10 blur-3xl" />
          <span className="absolute inset-0 bg-[radial-gradient(rgb(16_59_115/0.07)_1px,transparent_1.5px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]" />
        </div>
        <div className="relative m-auto w-full max-w-[520px] animate-[als-rise_500ms_ease-out]">
          <div className="relative overflow-hidden rounded-[24px] border border-white bg-white/90 px-6 py-[clamp(16px,4.5vh,48px)] shadow-[0_32px_80px_-24px_rgb(13_27_62/0.28),0_8px_24px_-12px_rgb(13_27_62/0.12)] ring-1 ring-line/80 backdrop-blur-xl min-[480px]:px-10 min-[1200px]:px-12">
            <span aria-hidden className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-navy-start via-primary to-accent" />
            <SignIn onSignedIn={enter} />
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
  { icon: BookOpen, label: 'Courses and lessons' },
  { icon: Gamepad2, label: 'Learning games' },
  { icon: ListChecks, label: 'Quizzes and question bank' },
];

/** Curved waves along the bottom of the navy panel, with a golden accent line. */
function Waves({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 800 160" preserveAspectRatio="none" className={className}>
      <path d="M0 70 C 160 10 320 130 480 80 S 720 30 800 60 V160 H0 Z" fill="rgb(22 80 216 / 0.35)" />
      <path d="M0 110 C 180 60 340 150 520 110 S 720 80 800 100 V160 H0 Z" fill="rgb(10 42 107 / 0.7)" />
      <path d="M0 92 C 170 38 330 142 500 96 S 720 52 800 78" fill="none" stroke="rgb(243 156 18 / 0.8)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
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
        <circle cx="100" cy="100" r="90" fill="none" stroke="rgb(243 156 18 / 0.5)" strokeWidth="1" strokeDasharray="160 400" />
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
      <h1 ref={ref} tabIndex={-1} className="font-heading text-[26px] font-semibold leading-tight tracking-tight text-ink outline-none min-[480px]:text-[30px]">
        {text}
      </h1>
      <p className="mt-2 text-[15px] text-muted min-[480px]:text-base">{children}</p>
    </div>
  );
}

interface FieldProps {
  id: string;
  'aria-invalid': boolean;
  'aria-describedby': string | undefined;
}

/** Label and error for one control, styled like the Super Admin form. */
function Field({ label, error, children }: { label: string; error?: string; children: (f: FieldProps) => ReactNode }) {
  const id = useId();
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1.5 block text-[13px] font-semibold text-ink/90">
        {label}
      </label>
      {children({ id, 'aria-invalid': Boolean(error), 'aria-describedby': error ? `${id}-error` : undefined })}
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-xs font-medium text-error">
          {error}
        </p>
      )}
    </div>
  );
}

const fieldStyle =
  'h-[clamp(44px,6.6vh,54px)] w-full rounded-xl border border-[#C9D4EA]/80 bg-[#F7F9FD] pl-12 pr-4 text-base text-ink shadow-[inset_0_1px_2px_rgb(13_27_62/0.04)] transition-[border-color,box-shadow,background-color] duration-150 placeholder:text-muted hover:border-primary/40 focus-visible:border-primary focus-visible:bg-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15 aria-[invalid=true]:border-error aria-[invalid=true]:focus-visible:ring-error/15';

function FieldIcon({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <Icon
      aria-hidden
      className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted transition-colors duration-150 group-focus-within:text-primary"
    />
  );
}

const TextInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(({ className, ...props }, ref) => (
  <input ref={ref} className={cn(fieldStyle, className)} {...props} />
));
TextInput.displayName = 'TextInput';

const PasswordInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(({ className, ...props }, ref) => {
  const [shown, setShown] = useState(false);
  const Icon = shown ? EyeOff : Eye;
  return (
    <span className="group relative block">
      <FieldIcon icon={LockKeyhole} />
      <TextInput ref={ref} {...props} type={shown ? 'text' : 'password'} className={cn('pr-14', className)} />
      <button
        type="button"
        aria-label={shown ? 'Hide password' : 'Show password'}
        aria-pressed={shown}
        className="absolute inset-y-0 right-1.5 my-auto grid size-10 place-items-center rounded-lg text-muted transition-colors duration-150 hover:bg-info-soft hover:text-primary"
        onClick={() => setShown(!shown)}
      >
        <Icon className="size-5" aria-hidden />
      </button>
    </span>
  );
});
PasswordInput.displayName = 'PasswordInput';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const signInSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Enter the email ID.')
    .refine((v) => v === '' || EMAIL.test(v), 'Enter a valid email ID.'),
  password: z.string().min(1, 'Enter your password.'),
});
type SignInValues = z.infer<typeof signInSchema>;

function SignIn({ onSignedIn }: { onSignedIn: (c: PublicCreator) => void }) {
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignInValues>({ resolver: zodResolver(signInSchema), defaultValues: { email: '', password: '' } });

  // Frontend-only: no request is sent and no credentials are compared (see signInLocally).
  const onSubmit = async (v: SignInValues) => {
    setFormError(null);
    try {
      onSignedIn(await signInLocally(v.email, v.password));
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Sign-in failed.');
    }
  };

  return (
    <>
      <Title text="Creator Login">Welcome back. Sign in to the ALS Content Creator studio.</Title>
      <form noValidate className="space-y-[clamp(12px,2.2vh,24px)]" onSubmit={handleSubmit(onSubmit)}>
        <Field label="Email ID" error={errors.email?.message}>
          {(f) => (
            <span className="group relative block">
              <FieldIcon icon={Mail} />
              <TextInput {...f} {...register('email')} type="email" inputMode="email" placeholder="you@als.demo" autoComplete="username" spellCheck={false} />
            </span>
          )}
        </Field>
        <Field label="Password" error={errors.password?.message}>
          {(f) => <PasswordInput {...f} {...register('password')} placeholder="Enter your password" autoComplete="current-password" />}
        </Field>
        {formError && (
          <p role="alert" className="flex items-start gap-2 rounded-[10px] bg-error-soft px-3.5 py-2.5 text-[13px] text-error">
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
            {formError}
          </p>
        )}
        <div className="pt-1">
          <button
            type="submit"
            disabled={isSubmitting}
            aria-busy={isSubmitting || undefined}
            className="group relative inline-flex h-[clamp(46px,7vh,58px)] w-full items-center justify-center gap-2 overflow-hidden whitespace-nowrap rounded-xl bg-gradient-to-r from-navy-start to-primary px-4 font-sans text-base font-semibold tracking-wide text-white shadow-[0_16px_32px_-12px_rgb(22_80_216/0.65)] transition-[transform,box-shadow] duration-200 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-primary/60 disabled:cursor-not-allowed disabled:opacity-45 enabled:hover:-translate-y-0.5 enabled:hover:shadow-[0_22px_40px_-14px_rgb(22_80_216/0.75)] enabled:active:translate-y-0"
          >
            <span aria-hidden className="absolute inset-0 bg-gradient-to-r from-white/0 via-white/15 to-white/0 opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
            <span aria-hidden className="absolute inset-x-0 bottom-0 h-[3px] bg-gradient-to-r from-transparent via-accent to-[#FFD27A]" />
            {isSubmitting && <Loader2 className="relative size-5 animate-spin" aria-hidden />}
            <span className="relative">Login</span>
            <span
              aria-hidden
              className="relative grid size-7 place-items-center rounded-full bg-gradient-to-br from-[#FFC14D] to-accent shadow-[0_4px_10px_rgb(243_156_18/0.45)] transition-transform duration-200 group-hover:translate-x-1"
            >
              <ArrowRight className="size-4 text-navy-deep" strokeWidth={2.5} />
            </span>
          </button>
        </div>
      </form>
    </>
  );
}

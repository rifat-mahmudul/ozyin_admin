"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ClipboardEvent,
  KeyboardEvent,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { BrandLogo } from "@/components/shared/brand-logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiClientError } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import {
  forgotPasswordRequest,
  loginRequest,
  logoutRequest,
  resendLoginOtpRequest,
  resetPasswordRequest,
  verifyLoginOtpRequest,
} from "@/services/auth.service";

export type AuthPortalMode = "login" | "login_otp" | "forgot" | "reset";

const BD_PHONE_REGEX = /^01[3-9]\d{8}$/;

function normalizeBdPhone(raw: string): string | null {
  let cleaned = raw.replace(/[\s\-()]+/g, "");
  if (cleaned.startsWith("+880")) {
    cleaned = cleaned.slice(3);
  } else if (cleaned.startsWith("880")) {
    cleaned = cleaned.slice(2);
  }
  return BD_PHONE_REGEX.test(cleaned) ? cleaned : null;
}

const loginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(1, "Enter your staff email or mobile number")
    .refine(
      (val) =>
        val.includes("@")
          ? z.email().safeParse(val.toLowerCase()).success
          : Boolean(normalizeBdPhone(val)),
      "Enter a valid staff email or BD mobile number (01XXXXXXXXX)",
    ),
  password: z.string().min(1, "Password is required"),
});

const forgotSchema = z.object({
  email: z.email("Enter a valid staff email address"),
});

const resetSchema = z
  .object({
    email: z.email("Enter a valid staff email address"),
    newPassword: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(128, "Password cannot exceed 128 characters"),
    confirmPassword: z.string().min(1, "Please confirm your new password"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

type LoginFormValues = z.infer<typeof loginSchema>;
type ForgotFormValues = z.infer<typeof forgotSchema>;
type ResetFormValues = z.infer<typeof resetSchema>;

function getSafeNextPath(raw: string | null): string {
  if (
    !raw ||
    !raw.startsWith("/admin") ||
    raw.startsWith("//") ||
    raw.startsWith("/\\")
  ) {
    return "/admin";
  }
  return raw;
}

function getPasswordStrength(pw: string) {
  const checks = {
    length: pw.length >= 8,
    mixedCase: /[a-z]/.test(pw) && /[A-Z]/.test(pw),
    number: /\d/.test(pw),
    symbol: /[^A-Za-z0-9]/.test(pw),
  };
  const score = Object.values(checks).filter(Boolean).length;
  const label =
    score === 0
      ? "Enter password"
      : score <= 1
        ? "Weak"
        : score === 2
          ? "Fair"
          : score === 3
            ? "Good"
            : "Strong";
  return { checks, score, label };
}

function OtpSixInput({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
}) {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = useMemo(
    () => Array.from({ length: 6 }, (_, i) => value[i] ?? ""),
    [value],
  );

  const handleDigitChange = (index: number, raw: string) => {
    const cleaned = raw.replace(/\D/g, "");
    if (!cleaned) {
      const next = digits.map((d, i) => (i === index ? "" : d)).join("");
      onChange(next);
      return;
    }

    if (cleaned.length > 1) {
      const merged = cleaned.slice(0, 6);
      onChange(merged);
      const targetIdx = Math.min(5, merged.length - 1);
      inputRefs.current[targetIdx]?.focus();
      return;
    }

    const nextDigits = [...digits];
    nextDigits[index] = cleaned;
    onChange(nextDigits.join(""));

    if (index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowLeft" && index > 0) {
      e.preventDefault();
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < 5) {
      e.preventDefault();
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    onChange(pasted);
    inputRefs.current[Math.min(5, Math.max(0, pasted.length - 1))]?.focus();
  };

  return (
    <div className="grid grid-cols-6 gap-1.5" role="group" aria-label="6-digit security code">
      {digits.map((digit, index) => (
        <input
          key={index}
          ref={(el) => {
            inputRefs.current[index] = el;
          }}
          type="text"
          inputMode="numeric"
          autoComplete={index === 0 ? "one-time-code" : "off"}
          maxLength={6}
          disabled={disabled}
          value={digit}
          onChange={(e) => handleDigitChange(index, e.target.value)}
          onKeyDown={(e) => handleKeyDown(index, e)}
          onPaste={handlePaste}
          aria-label={`Digit ${index + 1}`}
          className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 text-center font-mono text-sm font-bold text-zinc-950 transition-all focus:border-brand focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand/20 disabled:opacity-50"
        />
      ))}
    </div>
  );
}

function AdminAuthCard({ initialMode }: { initialMode: AuthPortalMode }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  const paramEmail = searchParams.get("email") ?? "";
  const [mode, setMode] = useState<AuthPortalMode>(initialMode);
  const [sharedEmail, setSharedEmail] = useState(paramEmail);
  const [showPassword, setShowPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [loginOtpCode, setLoginOtpCode] = useState("");
  const [loginChallengeId, setLoginChallengeId] = useState<string | null>(null);
  const [loginOtpDestination, setLoginOtpDestination] = useState("");
  const [loginOtpChannel, setLoginOtpChannel] = useState<"EMAIL" | "SMS">(
    "EMAIL",
  );
  const [loginCooldown, setLoginCooldown] = useState(0);
  const [verifyingLoginOtp, setVerifyingLoginOtp] = useState(false);
  const [resendingLoginOtp, setResendingLoginOtp] = useState(false);
  const [newPasswordPreview, setNewPasswordPreview] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resending, setResending] = useState(false);

  const [serverError, setServerError] = useState<string | null>(null);
  const [serverNotice, setServerNotice] = useState<string | null>(null);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  useEffect(() => {
    if (loginCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setLoginCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [loginCooldown]);

  const loginForm = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { identifier: paramEmail, password: "" },
  });

  const forgotForm = useForm<ForgotFormValues>({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: paramEmail },
  });

  const resetForm = useForm<ResetFormValues>({
    resolver: zodResolver(resetSchema),
    defaultValues: { email: paramEmail, newPassword: "", confirmPassword: "" },
  });

  const strength = getPasswordStrength(newPasswordPreview);

  const switchMode = (
    nextMode: AuthPortalMode,
    options?: { email?: string; notice?: string | null },
  ) => {
    const emailToCarry = options?.email ?? sharedEmail;
    if (emailToCarry) {
      setSharedEmail(emailToCarry);
      loginForm.setValue("identifier", emailToCarry);
      if (emailToCarry.includes("@")) {
        forgotForm.setValue("email", emailToCarry);
        resetForm.setValue("email", emailToCarry);
      }
    }
    setServerError(null);
    setServerNotice(options?.notice ?? null);
    setMode(nextMode);
  };

  const handleLoginSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    setServerNotice(null);
    const cleaned = values.identifier.trim();
    const formattedIdentifier = cleaned.includes("@")
      ? cleaned.toLowerCase()
      : (normalizeBdPhone(cleaned) ?? cleaned);
    setSharedEmail(formattedIdentifier);

    try {
      const challenge = await loginRequest({
        identifier: formattedIdentifier,
        password: values.password,
      });
      setLoginChallengeId(challenge.challengeId);
      setLoginOtpDestination(challenge.destination);
      setLoginOtpChannel(challenge.channel);
      setLoginOtpCode("");
      setLoginCooldown(challenge.resendAvailableInSeconds || 60);
      switchMode("login_otp", {
        notice: `Enter the 6-digit security code sent via ${challenge.channel === "SMS" ? "SMS" : "email"} to ${challenge.destination}.`,
      });
    } catch (error) {
      if (error instanceof ApiClientError) {
        setServerError(error.message);
      } else {
        setServerError(
          "Unable to reach the authentication API. Please verify the backend service is running.",
        );
      }
    }
  };

  const handleLoginOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginChallengeId) return;
    setServerError(null);
    setServerNotice(null);

    if (!/^\d{6}$/.test(loginOtpCode)) {
      setServerError("Please enter the complete 6-digit verification code.");
      return;
    }

    setVerifyingLoginOtp(true);
    try {
      const session = await verifyLoginOtpRequest({
        challengeId: loginChallengeId,
        otp: loginOtpCode,
      });

      if (session.user.role !== "ADMIN") {
        await logoutRequest().catch(() => undefined);
        setLoginChallengeId(null);
        setLoginOtpCode("");
        switchMode("login");
        setServerError(
          session.user.role === "MODERATOR"
            ? "Moderator accounts must sign in through the Moderator Desk."
            : "This console is restricted to administrators. Only admin accounts can sign in here.",
        );
        return;
      }

      queryClient.clear();
      queryClient.setQueryData(["auth", "me"], session.user);
      const nextPath = getSafeNextPath(searchParams.get("next"));
      router.replace(nextPath);
    } catch (error) {
      if (error instanceof ApiClientError) {
        setServerError(error.message);
      } else {
        setServerError(
          "Unable to verify your login code. Please try again.",
        );
      }
    } finally {
      setVerifyingLoginOtp(false);
    }
  };

  const handleResendLoginOtp = async () => {
    if (!loginChallengeId || loginCooldown > 0 || resendingLoginOtp) return;
    setResendingLoginOtp(true);
    setServerError(null);
    try {
      const next = await resendLoginOtpRequest(loginChallengeId);
      setLoginChallengeId(next.challengeId);
      setLoginOtpDestination(next.destination);
      setLoginOtpChannel(next.channel);
      setLoginCooldown(next.resendAvailableInSeconds || 60);
      setServerNotice(
        `A fresh 6-digit code was sent via ${next.channel === "SMS" ? "SMS" : "email"} to ${next.destination}.`,
      );
    } catch (error) {
      setServerError(
        error instanceof ApiClientError
          ? error.message
          : "Unable to resend verification code.",
      );
    } finally {
      setResendingLoginOtp(false);
    }
  };

  const handleForgotSubmit = async (values: ForgotFormValues) => {
    setServerError(null);
    setServerNotice(null);
    const normalizedEmail = values.email.trim().toLowerCase();
    setSharedEmail(normalizedEmail);

    try {
      const message = await forgotPasswordRequest(normalizedEmail);
      setOtpCode("");
      setNewPasswordPreview("");
      setResendCooldown(60);
      resetForm.setValue("email", normalizedEmail);
      resetForm.setValue("newPassword", "");
      resetForm.setValue("confirmPassword", "");
      switchMode("reset", {
        email: normalizedEmail,
        notice: message,
      });
    } catch (error) {
      setServerError(
        error instanceof ApiClientError
          ? error.message
          : "Unable to send password reset code right now.",
      );
    }
  };

  const handleResendCode = async () => {
    const emailToSend = resetForm.getValues("email").trim().toLowerCase();
    if (!emailToSend || resendCooldown > 0 || resending) return;

    setResending(true);
    setServerError(null);
    try {
      const message = await forgotPasswordRequest(emailToSend);
      setResendCooldown(60);
      setServerNotice(message);
    } catch (error) {
      setServerError(
        error instanceof ApiClientError
          ? error.message
          : "Unable to resend verification code.",
      );
    } finally {
      setResending(false);
    }
  };

  const handleResetSubmit = async (values: ResetFormValues) => {
    setServerError(null);
    setServerNotice(null);

    if (!/^\d{6}$/.test(otpCode)) {
      setServerError("Please enter the complete 6-digit verification code sent to your email.");
      return;
    }

    const normalizedEmail = values.email.trim().toLowerCase();

    try {
      const message = await resetPasswordRequest({
        email: normalizedEmail,
        otp: otpCode,
        newPassword: values.newPassword,
      });
      queryClient.clear();
      setOtpCode("");
      switchMode("login", {
        email: normalizedEmail,
        notice: message,
      });
    } catch (error) {
      setServerError(
        error instanceof ApiClientError
          ? error.message
          : "Unable to reset password. Please verify your 6-digit code and try again.",
      );
    }
  };

  return (
    <div className="w-full max-w-[400px] rounded-2xl border border-zinc-200/90 border-t-2 border-t-[#fa5100] bg-white p-6 shadow-[0_20px_50px_-24px_rgba(12,14,20,0.14)] sm:p-8 lg:max-w-[360px] lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none">
      <div className="mb-6 flex items-center justify-between lg:hidden">
        <BrandLogo size="sm" />
        <span className="rounded-md border border-zinc-200 bg-zinc-50 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-600">
          Admin Console
        </span>
      </div>

      {/* Mode Header */}
      {mode === "login" && (
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#fa5100]" />
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-500">
              Administrator Access
            </span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-950">
            Sign in to Admin HQ
          </h1>
          <p className="text-sm text-zinc-500">
            Enter your executive credentials to access OZYIN operations.
          </p>
        </div>
      )}

      {mode === "login_otp" && (
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => {
              setLoginChallengeId(null);
              setLoginOtpCode("");
              switchMode("login");
            }}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 transition-colors hover:text-zinc-950 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to sign in
          </button>
          <div className="space-y-1 pt-1">
            <div className="flex items-center gap-2">
              <KeyRound className="h-3.5 w-3.5 text-[#fa5100]" />
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-500">
                Two-Step Verification
              </span>
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-zinc-950">
              Enter login OTP
            </h1>
            <p className="text-sm text-zinc-500">
              Confirm your identity with the 6-digit code sent via{" "}
              {loginOtpChannel === "SMS" ? "SMS" : "email"} to{" "}
              <span className="font-mono font-semibold text-zinc-800">
                {loginOtpDestination}
              </span>
              .
            </p>
          </div>
        </div>
      )}

      {mode === "forgot" && (
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => switchMode("login")}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 transition-colors hover:text-zinc-950 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to sign in
          </button>
          <div className="space-y-1 pt-1">
            <div className="flex items-center gap-2">
              <Mail className="h-3.5 w-3.5 text-[#fa5100]" />
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-500">
                Recovery Step 1 of 2
              </span>
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-zinc-950">
              Forgot password?
            </h1>
            <p className="text-sm text-zinc-500">
              Enter your registered administrator email. We will send a 6-digit security code valid for 5 minutes.
            </p>
          </div>
        </div>
      )}

      {mode === "reset" && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => switchMode("forgot")}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 transition-colors hover:text-zinc-950 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Change email
            </button>
            <button
              type="button"
              onClick={() => switchMode("login")}
              className="text-xs font-medium text-zinc-500 transition-colors hover:text-zinc-950 cursor-pointer"
            >
              Sign in
            </button>
          </div>
          <div className="space-y-1 pt-1">
            <div className="flex items-center gap-2">
              <KeyRound className="h-3.5 w-3.5 text-[#fa5100]" />
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-500">
                Recovery Step 2 of 2
              </span>
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-zinc-950">
              Set a new password
            </h1>
            <p className="text-sm text-zinc-500">
              Verify your 6-digit code and choose a strong new password. All existing sessions will be signed out.
            </p>
          </div>
        </div>
      )}

      {/* Alerts */}
      {serverNotice && (
        <div
          role="status"
          className="mt-5 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/90 px-3.5 py-2.5 text-xs leading-relaxed text-emerald-800"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          <span>{serverNotice}</span>
        </div>
      )}

      {serverError && (
        <div
          role="alert"
          className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs leading-relaxed text-red-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{serverError}</span>
        </div>
      )}

      {/* SIGN IN FORM */}
      {mode === "login" && (
        <form
          onSubmit={loginForm.handleSubmit(handleLoginSubmit)}
          className="mt-6 space-y-4"
          noValidate
        >
          <div className="space-y-1.5">
            <Label htmlFor="admin-login-identifier" className="text-xs font-medium text-zinc-800">
              Staff Email or Mobile Number
            </Label>
            <Input
              id="admin-login-identifier"
              type="text"
              autoComplete="username"
              autoFocus
              placeholder="admin@ozyin.com or 017XXXXXXXX"
              className="h-10.5 rounded-xl border-zinc-200 bg-zinc-50/60 text-sm text-zinc-950 focus:bg-white"
              {...loginForm.register("identifier", {
                onChange: (e) => setSharedEmail(e.target.value),
              })}
            />
            {loginForm.formState.errors.identifier && (
              <p className="text-xs text-red-600">
                {loginForm.formState.errors.identifier.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="admin-login-password" className="text-xs font-medium text-zinc-800">
                Password
              </Label>
              <div className="flex items-center gap-2.5">
                {capsLockOn && (
                  <span className="inline-flex items-center gap-1 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700">
                    <ShieldAlert className="h-3 w-3" />
                    Caps Lock
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const idVal = loginForm.getValues("identifier");
                    switchMode("forgot", {
                      email: idVal.includes("@") ? idVal : "",
                    });
                  }}
                  className="text-xs font-medium text-[#fa5100] hover:text-[#df4800] hover:underline cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>
            </div>
            <div className="relative">
              <Input
                id="admin-login-password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Enter your password"
                className="h-10.5 rounded-xl border-zinc-200 bg-zinc-50/60 pr-10 text-sm text-zinc-950 focus:bg-white"
                onKeyUp={(e) => setCapsLockOn(e.getModifierState("CapsLock"))}
                onKeyDown={(e) => setCapsLockOn(e.getModifierState("CapsLock"))}
                {...loginForm.register("password")}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-zinc-400 transition-colors hover:text-zinc-700 cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
            {loginForm.formState.errors.password && (
              <p className="text-xs text-red-600">
                {loginForm.formState.errors.password.message}
              </p>
            )}
          </div>

          <Button
            type="submit"
            loading={loginForm.formState.isSubmitting}
            loadingText="Sending OTP..."
            className="mt-2 h-10.5 w-full rounded-xl bg-[#fa5100] bg-none text-sm font-semibold text-white shadow-sm hover:bg-[#e24900] focus-visible:ring-[#fa5100]"
          >
            <span>Continue with OTP</span>
            <ArrowRight className="h-4 w-4" />
          </Button>

          <div className="flex items-center justify-between pt-1 text-xs text-zinc-500">
            <span>Already received a recovery OTP?</span>
            <button
              type="button"
              onClick={() => {
                const idVal = loginForm.getValues("identifier");
                switchMode("reset", {
                  email: idVal.includes("@") ? idVal : "",
                });
              }}
              className="font-medium text-zinc-800 hover:text-[#fa5100] hover:underline cursor-pointer"
            >
              Reset password →
            </button>
          </div>
        </form>
      )}

      {/* LOGIN 2FA OTP FORM */}
      {mode === "login_otp" && (
        <form onSubmit={handleLoginOtpSubmit} className="mt-6 space-y-4" noValidate>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-medium text-zinc-800">
                6-Digit Verification Code
              </Label>
              <button
                type="button"
                disabled={loginCooldown > 0 || resendingLoginOtp}
                onClick={() => void handleResendLoginOtp()}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#fa5100] disabled:text-zinc-400 hover:underline cursor-pointer disabled:cursor-not-allowed"
              >
                <RotateCcw className="h-3 w-3" />
                {loginCooldown > 0
                  ? `Resend in ${loginCooldown}s`
                  : resendingLoginOtp
                    ? "Sending..."
                    : "Resend code"}
              </button>
            </div>
            <OtpSixInput
              value={loginOtpCode}
              onChange={setLoginOtpCode}
              disabled={verifyingLoginOtp}
            />
          </div>

          <Button
            type="submit"
            loading={verifyingLoginOtp}
            loadingText="Verifying session..."
            disabled={loginOtpCode.length !== 6}
            className="mt-2 h-10.5 w-full rounded-xl bg-[#fa5100] bg-none text-sm font-semibold text-white shadow-sm hover:bg-[#e24900] focus-visible:ring-[#fa5100]"
          >
            <span>Verify & Sign in to Console</span>
            <ArrowRight className="h-4 w-4" />
          </Button>
        </form>
      )}

      {/* FORGOT PASSWORD FORM */}
      {mode === "forgot" && (
        <form
          onSubmit={forgotForm.handleSubmit(handleForgotSubmit)}
          className="mt-6 space-y-4"
          noValidate
        >
          <div className="space-y-1.5">
            <Label htmlFor="admin-forgot-email" className="text-xs font-medium text-zinc-800">
              Account Email Address
            </Label>
            <Input
              id="admin-forgot-email"
              type="email"
              autoComplete="email"
              autoFocus
              placeholder="admin@ozyin.com"
              className="h-10.5 rounded-xl border-zinc-200 bg-zinc-50/60 text-sm text-zinc-950 focus:bg-white"
              {...forgotForm.register("email")}
            />
            {forgotForm.formState.errors.email && (
              <p className="text-xs text-red-600">
                {forgotForm.formState.errors.email.message}
              </p>
            )}
          </div>

          <Button
            type="submit"
            loading={forgotForm.formState.isSubmitting}
            loadingText="Sending recovery code..."
            className="h-10.5 w-full rounded-xl"
          >
            <Mail className="h-4 w-4" />
            <span>Send 6-Digit Reset Code</span>
          </Button>

          <div className="flex items-center justify-between pt-1 text-xs text-zinc-500">
            <span>Already have your 6-digit OTP?</span>
            <button
              type="button"
              onClick={() =>
                switchMode("reset", { email: forgotForm.getValues("email") })
              }
              className="font-medium text-[#fa5100] hover:underline cursor-pointer"
            >
              Enter code now →
            </button>
          </div>
        </form>
      )}

      {/* RESET PASSWORD FORM */}
      {mode === "reset" && (
        <form
          onSubmit={resetForm.handleSubmit(handleResetSubmit)}
          className="mt-6 space-y-4"
          noValidate
        >
          <div className="space-y-1.5">
            <Label htmlFor="admin-reset-email" className="text-xs font-medium text-zinc-800">
              Account Email
            </Label>
            <Input
              id="admin-reset-email"
              type="email"
              autoComplete="email"
              placeholder="admin@ozyin.com"
              className="h-10 rounded-xl border-zinc-200 bg-zinc-50/60 text-sm text-zinc-950 focus:bg-white"
              {...resetForm.register("email")}
            />
            {resetForm.formState.errors.email && (
              <p className="text-xs text-red-600">
                {resetForm.formState.errors.email.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-medium text-zinc-800">
                6-Digit Security Code
              </Label>
              <button
                type="button"
                disabled={resendCooldown > 0 || resending}
                onClick={() => void handleResendCode()}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#fa5100] hover:underline disabled:cursor-not-allowed disabled:text-zinc-400 disabled:no-underline cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                {resendCooldown > 0
                  ? `Resend in ${resendCooldown}s`
                  : resending
                    ? "Sending..."
                    : "Resend code"}
              </button>
            </div>
            <OtpSixInput
              value={otpCode}
              onChange={setOtpCode}
              disabled={resetForm.formState.isSubmitting}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="admin-reset-pw" className="text-xs font-medium text-zinc-800">
              New Password
            </Label>
            <div className="relative">
              <Input
                id="admin-reset-pw"
                type={showNewPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder="At least 8 characters"
                className="h-10 rounded-xl border-zinc-200 bg-zinc-50/60 pr-10 text-sm text-zinc-950 focus:bg-white"
                {...resetForm.register("newPassword", {
                  onChange: (e) => setNewPasswordPreview(e.target.value),
                })}
              />
              <button
                type="button"
                onClick={() => setShowNewPassword((p) => !p)}
                aria-label={showNewPassword ? "Hide new password" : "Show new password"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-zinc-400 hover:text-zinc-700 cursor-pointer"
              >
                {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {resetForm.formState.errors.newPassword && (
              <p className="text-xs text-red-600">
                {resetForm.formState.errors.newPassword.message}
              </p>
            )}

            {/* 4-segment Password Strength Bar */}
            {newPasswordPreview.length > 0 && (
              <div className="space-y-1.5 pt-1">
                <div className="grid grid-cols-4 gap-1.5">
                  {[1, 2, 3, 4].map((step) => (
                    <span
                      key={step}
                      className={cn(
                        "h-1 rounded-full transition-colors",
                        strength.score >= step
                          ? strength.score <= 1
                            ? "bg-red-500"
                            : strength.score === 2
                              ? "bg-amber-500"
                              : strength.score === 3
                                ? "bg-sky-500"
                                : "bg-emerald-500"
                          : "bg-zinc-200",
                      )}
                    />
                  ))}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500">
                  <span className="font-medium text-zinc-700">
                    Strength: {strength.label}
                  </span>
                  <div className="flex items-center gap-2 font-mono text-[10px]">
                    <span className={strength.checks.length ? "text-emerald-700" : ""}>
                      {strength.checks.length ? <Check className="inline h-3 w-3" /> : "○"} 8+ chars
                    </span>
                    <span className={strength.checks.mixedCase ? "text-emerald-700" : ""}>
                      {strength.checks.mixedCase ? <Check className="inline h-3 w-3" /> : "○"} Aa
                    </span>
                    <span className={strength.checks.number ? "text-emerald-700" : ""}>
                      {strength.checks.number ? <Check className="inline h-3 w-3" /> : "○"} 0-9
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="admin-reset-confirm" className="text-xs font-medium text-zinc-800">
              Confirm New Password
            </Label>
            <div className="relative">
              <Input
                id="admin-reset-confirm"
                type={showConfirmPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder="Repeat new password"
                className="h-10 rounded-xl border-zinc-200 bg-zinc-50/60 pr-10 text-sm text-zinc-950 focus:bg-white"
                {...resetForm.register("confirmPassword")}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((p) => !p)}
                aria-label={showConfirmPassword ? "Hide confirmation" : "Show confirmation"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-zinc-400 hover:text-zinc-700 cursor-pointer"
              >
                {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {resetForm.formState.errors.confirmPassword && (
              <p className="text-xs text-red-600">
                {resetForm.formState.errors.confirmPassword.message}
              </p>
            )}
          </div>

          <Button
            type="submit"
            loading={resetForm.formState.isSubmitting}
            loadingText="Updating password..."
            className="h-10.5 w-full rounded-xl"
          >
            <ShieldCheck className="h-4 w-4" />
            <span>Reset Password &amp; Revoke Old Sessions</span>
          </Button>
        </form>
      )}

      {/* Footer Security Policy Note */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200/80 pt-4 text-[11px] text-zinc-500">
        <span className="inline-flex items-center gap-1.5">
          <Lock className="h-3.5 w-3.5 text-zinc-400" />
          HttpOnly + CSRF + Rotating Sessions
        </span>
        {mode !== "forgot" && (
          <Link
            href="/forgot-password"
            className="font-medium text-zinc-600 hover:text-[#fa5100] hover:underline"
          >
            Account recovery
          </Link>
        )}
      </div>
    </div>
  );
}

export function AdminAuthPortal({
  initialMode = "login",
}: {
  initialMode?: AuthPortalMode;
}) {
  return (
    <div className="grid min-h-screen bg-[#f6f7f9] text-zinc-950 lg:grid-cols-10 lg:bg-white">
      {/* Left 70% Sculptural Gradient Panel */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-[#0a0c11] p-10 text-white lg:col-span-7 lg:flex xl:p-14">
        {/* Multi-layered Sculptural Mesh Gradient */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage: [
              "radial-gradient(100% 75% at 88% 16%, rgba(250, 81, 0, 0.38) 0%, rgba(250, 81, 0, 0) 60%)",
              "radial-gradient(95% 80% at 14% 88%, rgba(234, 88, 12, 0.30) 0%, rgba(124, 45, 18, 0.14) 45%, rgba(10, 12, 17, 0) 74%)",
              "conic-gradient(from 40deg at 42% 52%, rgba(250, 81, 0, 0.24) 0deg, rgba(19, 23, 34, 0.85) 110deg, rgba(255, 255, 255, 0.06) 195deg, rgba(13, 16, 23, 0.94) 280deg, rgba(250, 81, 0, 0.24) 360deg)",
              "linear-gradient(145deg, #0d1017 0%, #171a26 50%, #090b10 100%)",
            ].join(", "),
          }}
        />

        {/* Architectural Prism & Orbital Rings */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 top-1/2 h-[440px] w-[440px] -translate-y-1/2 rounded-full border border-white/10 bg-gradient-to-tr from-[#fa5100]/18 via-transparent to-white/[0.06] backdrop-blur-2xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 bottom-12 h-80 w-80 -rotate-12 rounded-[2.5rem] border border-white/10 bg-gradient-to-bl from-[#fa5100]/22 via-white/[0.02] to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-gradient-to-b from-transparent via-white/12 to-transparent"
        />

        {/* Top Brand Only */}
        <div className="relative z-10 flex items-center justify-between gap-4">
          <BrandLogo size="md" onDark />
          <span className="rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-zinc-300 backdrop-blur-md">
            Admin
          </span>
        </div>

        {/* Clean Center Focal Emblem */}
        <div className="relative z-10 my-auto flex items-center justify-center py-12">
          <div className="relative flex h-44 w-44 rotate-45 items-center justify-center rounded-[2.25rem] border border-white/15 bg-gradient-to-br from-white/10 via-white/[0.03] to-[#fa5100]/20 shadow-[0_32px_80px_-16px_rgba(250,81,0,0.45)] backdrop-blur-xl">
            <div className="flex h-28 w-28 -rotate-45 items-center justify-center rounded-2xl border border-white/20 bg-gradient-to-tr from-[#fa5100] via-[#ff6d24] to-[#ff9b66] shadow-[0_14px_34px_-6px_rgba(250,81,0,0.65)]">
              <ShieldCheck className="h-11 w-11 text-white" strokeWidth={1.75} />
            </div>
          </div>
        </div>

        {/* Minimal Footer */}
        <div className="relative z-10 flex items-center justify-between text-[11px] text-zinc-400">
          <span className="font-mono tracking-wider uppercase text-zinc-300/80">
            OZYIN Commerce
          </span>
          <span>&copy; 2026</span>
        </div>
      </aside>

      {/* Right 30% Authentication Pane */}
      <main className="flex items-center justify-center px-5 py-8 sm:px-8 lg:col-span-3 lg:border-l lg:border-zinc-200/80 lg:bg-white lg:px-6 xl:px-8">
        <Suspense
          fallback={
            <div className="w-full max-w-[360px] space-y-5 rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm lg:border-0 lg:p-0 lg:shadow-none">
              <div className="h-4 w-32 animate-pulse rounded bg-zinc-200" />
              <div className="h-8 w-56 animate-pulse rounded bg-zinc-200" />
              <div className="h-10.5 w-full animate-pulse rounded-xl bg-zinc-100" />
              <div className="h-10.5 w-full animate-pulse rounded-xl bg-zinc-100" />
              <div className="h-10.5 w-full animate-pulse rounded-xl bg-zinc-200" />
            </div>
          }
        >
          <AdminAuthCard initialMode={initialMode} />
        </Suspense>
      </main>
    </div>
  );
}

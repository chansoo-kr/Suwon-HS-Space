import { useQueryClient } from "@tanstack/react-query"
import { useRouter } from "@tanstack/react-router"
import { useState } from "react"
import { runTeacherVerification } from "./browser/verify-flow"
import { teacherVerificationQuery } from "./queries"
import type { VerifyFlowFailure } from "./browser/verify-flow"
import type { FormEvent } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { viewerQueryOptions } from "@/features/auth/queries"
import * as m from "@/paraglide/messages"

const FAILURE_MESSAGES: Record<VerifyFlowFailure, () => string> = {
  unsupported_format: m.teacher_error_unsupported_format,
  wrong_password: m.teacher_error_wrong_password,
  unsupported_key: m.teacher_error_unsupported_key,
  rate_limited: m.teacher_error_rate_limited,
  challenge_expired: m.teacher_error_challenge_expired,
  invalid_certificate: m.teacher_error_invalid_certificate,
  untrusted_issuer: m.teacher_error_untrusted_issuer,
  expired: m.teacher_error_expired,
  not_personal: m.teacher_error_not_personal,
  invalid_signature: m.teacher_error_invalid_signature,
  revoked: m.teacher_error_revoked,
  revocation_unavailable: m.teacher_error_revocation_unavailable,
  certificate_in_use: m.teacher_error_certificate_in_use,
  access_revoked: m.teacher_error_access_revoked,
  unavailable: m.teacher_error_unavailable,
}

const FILE_INPUT =
  "h-11 cursor-pointer py-2 file:mr-3 file:h-7 file:rounded-md file:bg-secondary file:px-2 file:text-sm"

export function TeacherVerifyForm() {
  const router = useRouter()
  const queryClient = useQueryClient()
  const [certificateFile, setCertificateFile] = useState<File | null>(null)
  const [keyFile, setKeyFile] = useState<File | null>(null)
  const [password, setPassword] = useState("")
  const [pending, setPending] = useState(false)
  const [failure, setFailure] = useState<VerifyFlowFailure | null>(null)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!certificateFile || !keyFile || password.length === 0) return
    setPending(true)
    setFailure(null)
    const result = await runTeacherVerification({
      certificateFile,
      keyFile,
      password,
    })
    setPassword("")
    if (result.ok) {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: viewerQueryOptions.queryKey,
        }),
        queryClient.invalidateQueries({
          queryKey: teacherVerificationQuery.queryKey,
        }),
      ])
      await router.invalidate()
    } else {
      setFailure(result.reason)
    }
    setPending(false)
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5 p-5">
      <div className="flex flex-col gap-2">
        <Label htmlFor="epki-certificate">{m.teacher_cert_file()}</Label>
        <Input
          id="epki-certificate"
          type="file"
          accept=".cer,.der,.crt,.pem"
          className={FILE_INPUT}
          onChange={(event) =>
            setCertificateFile(event.target.files?.[0] ?? null)
          }
        />
        <p className="font-mono text-xs text-muted-foreground">
          {m.teacher_cert_file_hint()}
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="epki-key">{m.teacher_key_file()}</Label>
        <Input
          id="epki-key"
          type="file"
          accept=".key"
          className={FILE_INPUT}
          onChange={(event) => setKeyFile(event.target.files?.[0] ?? null)}
        />
        <p className="font-mono text-xs text-muted-foreground">
          {m.teacher_key_file_hint()}
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="epki-password">{m.teacher_password()}</Label>
        <Input
          id="epki-password"
          type="password"
          autoComplete="off"
          className="h-11"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </div>
      {failure ? (
        <p role="alert" className="text-sm text-destructive">
          {FAILURE_MESSAGES[failure]()}
        </p>
      ) : null}
      <Button
        type="submit"
        className="h-11 self-start px-5"
        disabled={
          pending || !certificateFile || !keyFile || password.length === 0
        }
      >
        {pending ? m.teacher_working() : m.teacher_submit()}
      </Button>
    </form>
  )
}

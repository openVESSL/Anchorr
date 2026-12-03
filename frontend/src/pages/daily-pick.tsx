import { Send } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { ChannelSelect, Field, PageHeader, SaveBar, Section, SwitchRow, useSettingsForm } from "@/components/settings"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { api, ApiError } from "@/lib/api"
import { useT } from "@/lib/i18n"

// Same limit as DAILY_PICK_MAX_INTERVAL_MINUTES in utils/validation.js
const MAX_INTERVAL_MINUTES = 35791

function isValidInterval(value: unknown) {
  const text = String(value ?? "").trim()
  if (text === "") return true
  const minutes = /^\d+$/.test(text) ? Number(text) : NaN
  return minutes >= 1 && minutes <= MAX_INTERVAL_MINUTES
}

export function DailyPickPage() {
  const { t } = useT()
  const form = useSettingsForm({ DAILY_RANDOM_PICK_ENABLED: "false", DAILY_RANDOM_PICK_CHANNEL_ID: "", DAILY_RANDOM_PICK_INTERVAL: "1440" })

  const [sending, setSending] = useState(false)
  // A value saved before the limit existed stops the pick; say so as soon as the page opens
  const intervalError =
    form.errors.DAILY_RANDOM_PICK_INTERVAL ??
    (isValidInterval(form.values.DAILY_RANDOM_PICK_INTERVAL)
      ? undefined
      : t("Enter whole minutes from 1 to {max}. No pick is posted until this is fixed.", { max: MAX_INTERVAL_MINUTES }))

  async function test() {
    setSending(true)
    try {
      await api.post("/test-random-pick")
      toast.success(t("Random pick sent"))
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : t("Something went wrong"))
    } finally {
      setSending(false)
    }
  }

  return (
    <>
      <PageHeader
        title={t("Daily pick")}
        description={t("Posts a random movie or show from Seerr (trending, upcoming, a genre mix or a hidden gem) with a Request button.")}
        actions={
          <Button variant="outline" onClick={test} disabled={sending}>
            <Send /> {t("Send one now")}
          </Button>
        }
      />
      <Section title={t("Schedule")}>
        <SwitchRow form={form} name="DAILY_RANDOM_PICK_ENABLED" label={t("Post a random pick")} />
        <ChannelSelect form={form} name="DAILY_RANDOM_PICK_CHANNEL_ID" label={t("Channel")} />
        <Field id="pick-interval" label={t("Every (minutes)")} help={t("1440 minutes is once a day.")} error={intervalError}>
          <Input
            id="pick-interval"
            type="number"
            min={1}
            max={MAX_INTERVAL_MINUTES}
            className="w-32"
            value={String(form.values.DAILY_RANDOM_PICK_INTERVAL ?? "")}
            onChange={(e) => form.set("DAILY_RANDOM_PICK_INTERVAL", e.target.value)}
          />
        </Field>
      </Section>
      <SaveBar form={form} />
    </>
  )
}

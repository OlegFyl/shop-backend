import { Turnstile } from "@marsidev/react-turnstile"

interface TurnstileCaptchaProps {
    onToken: (token: string | null) => void
}

export default function TurnstileCaptcha({
    onToken,
}: TurnstileCaptchaProps) {
    return (
        <div className="turnstile-wrapper">
            <Turnstile
                siteKey={import.meta.env.VITE_TURNSTILE_SITE_KEY}
                options={{
                    theme: "light",
                    size: "normal",
                    language: "uk",
                    appearance: "interaction-only",
                }}
                onSuccess={onToken}
                onExpire={() => onToken(null)}
                onError={() => onToken(null)}
            />
        </div>
    )
}
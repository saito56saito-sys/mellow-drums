
import { Webhook } from "npm:standardwebhooks@1.0.0";
import { Resend } from "npm:resend";

const resend = new Resend(Deno.env.get("RESEND_API_KEY")!);

const hookSecret = Deno.env
  .get("SEND_EMAIL_HOOK_SECRET")!
  .replace("v1,whsec_", "");

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  try {
    const payload = await req.text();
    const headers = Object.fromEntries(req.headers);
    const webhook = new Webhook(hookSecret);

    const { user, email_data } = webhook.verify(payload, headers) as {
      user: { email: string };
      email_data: {
        token_hash: string;
        redirect_to: string;
        email_action_type: string;
      };
    };

    const confirmationUrl = new URL(
      `${Deno.env.get("SUPABASE_URL")}/auth/v1/verify`
    );

    confirmationUrl.searchParams.set("token", email_data.token_hash);
    confirmationUrl.searchParams.set("type", email_data.email_action_type);

    if (email_data.redirect_to) {
      confirmationUrl.searchParams.set(
        "redirect_to",
        email_data.redirect_to
      );
    }

    const { error } = await resend.emails.send({
      from: "mellow drums <onboarding@resend.dev>",
      to: [user.email],
      subject: "【mellow drums】メールアドレスの確認",
      html: `
        <div style="font-family: sans-serif; color: #51475a; line-height: 1.8;">
          <h2>mellow drums へようこそ！</h2>
          <p>アカウント登録ありがとうございます。</p>
          <p>以下のボタンからメールアドレスの確認を完了してください。</p>
          <p>
            <a href="${confirmationUrl.toString()}"
               style="display:inline-block; background:#e9b8d0; color:#51475a;
               padding:12px 24px; border-radius:24px; text-decoration:none;">
              メールアドレスを確認する
            </a>
          </p>
          <p>このメールに心当たりがない場合は、何もせず閉じてください。</p>
          <p>mellow drums</p>
        </div>
      `,
    });

    if (error) {
      throw error;
    }

    return new Response(JSON.stringify({}), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Send email hook error:", error);

    return new Response(
      JSON.stringify({
        error: {
          http_code: 500,
          message: "メール送信に失敗しました。",
        },
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      }
    );
  }
});

import html
import smtplib
from email.message import EmailMessage

from fastapi import HTTPException, status

from app.config import settings

ASSUNTO = "HelpDesk - redefinição de senha"


def configurado() -> bool:
    return bool(
        settings.SMTP_HOST.strip()
        and settings.SMTP_USER.strip()
        and settings.SMTP_PASSWORD.strip()
    )


def _remetente() -> str:
    return settings.SMTP_FROM.strip() or settings.SMTP_USER.strip()


def _conteudo_html(link: str) -> str:
    seguro = html.escape(link, quote=True)

    return f"""<!doctype html>
<html lang="pt-BR">
  <body style="margin:0;padding:0;background:#f4f4f9;font-family:Arial,Helvetica,sans-serif;color:#343a40;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f4f4f9;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border-radius:18px;box-shadow:0 18px 45px rgba(0,0,0,0.08);overflow:hidden;">
            <tr>
              <td style="background:linear-gradient(160deg,#6c757d 0%,#495057 55%,#343a40 100%);padding:28px 32px;text-align:center;color:#ffffff;">
                <div style="font-size:2rem;font-weight:700;letter-spacing:0.04em;">HelpDesk</div>
                <div style="font-size:0.9rem;color:rgba(255,255,255,0.75);margin-top:4px;">The Robbins</div>
              </td>
            </tr>
            <tr>
              <td style="padding:32px;">
                <h1 style="margin:0 0 16px;font-size:1.4rem;color:#495057;">Redefinição de senha</h1>
                <p style="margin:0 0 16px;font-size:0.95rem;line-height:1.6;">
                  Recebemos um pedido para redefinir a senha da sua conta HelpDesk.
                </p>
                <p style="margin:0 0 24px;font-size:0.95rem;line-height:1.6;">
                  Clique no botão abaixo para abrir a tela de nova senha em uma nova aba.
                </p>
                <p style="margin:0 0 28px;text-align:center;">
                  <a href="{seguro}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background:#6c757d;color:#ffffff;text-decoration:none;padding:14px 28px;border-radius:999px;font-weight:700;letter-spacing:0.04em;">
                    Redefinir minha senha
                  </a>
                </p>
                <p style="margin:0;font-size:0.8rem;color:#6c757d;line-height:1.5;word-break:break-all;">
                  Se o botão não funcionar, copie este endereço: {seguro}
                </p>
              </td>
            </tr>
            <tr>
              <td style="background:#f8f9fa;padding:18px 32px;text-align:center;font-size:0.75rem;color:#6c757d;">
                Se você não pediu essa redefinição, ignore este e-mail.
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>"""


def enviar_redefinicao_senha(destinatario: str, link: str) -> None:
    if not configurado():
        print(f"[email] SMTP não configurado. Link de redefinição: {link}")
        return

    mensagem = EmailMessage()
    mensagem["Subject"] = ASSUNTO
    mensagem["From"] = _remetente()
    mensagem["To"] = destinatario
    mensagem.set_content(
        "Recebemos um pedido para redefinir sua senha.\n\n"
        f"Acesse o link para criar uma nova senha:\n{link}\n\n"
        "Se você não pediu isso, ignore este e-mail."
    )
    mensagem.add_alternative(_conteudo_html(link), subtype="html")

    try:
        if settings.SMTP_USE_SSL:
            with smtplib.SMTP_SSL(
                settings.SMTP_HOST.strip(),
                settings.SMTP_PORT,
                timeout=10,
            ) as servidor:
                servidor.login(settings.SMTP_USER.strip(), settings.SMTP_PASSWORD)
                servidor.send_message(mensagem)
            return

        with smtplib.SMTP(
            settings.SMTP_HOST.strip(),
            settings.SMTP_PORT,
            timeout=10,
        ) as servidor:
            if settings.SMTP_USE_TLS:
                servidor.starttls()
            servidor.login(settings.SMTP_USER.strip(), settings.SMTP_PASSWORD)
            servidor.send_message(mensagem)
    except Exception as erro:
        print(f"[email] Falha ao enviar redefinição: {type(erro).__name__}: {erro}")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Não foi possível enviar o e-mail de redefinição. Tente novamente.",
        )

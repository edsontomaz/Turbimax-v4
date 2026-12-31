"use client";

type Props = { context: "global" | "application"; error: Error; reset: () => void };

export default function ApplicationError({ context, error, reset }: Props) {
  const message = (
    <main role="alert" className="space-y-3 p-6">
      <h1>Não foi possível carregar o Turbimax.</h1>
      <p>{error.message}</p>
      <button type="button" className="mr-4 underline" onClick={reset}>Tentar novamente</button>
      <a className="underline" href="/">Voltar ao início</a>
    </main>
  );
  return context === "global" ? <html lang="pt-BR"><body>{message}</body></html> : message;
}

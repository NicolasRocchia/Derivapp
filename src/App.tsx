export default function App() {
  return (
    <main className="flex min-h-dvh flex-col bg-fondo text-texto">
      <header className="bg-primario px-4 py-3 text-white">
        <p className="text-xs font-medium uppercase tracking-wide text-white/70">AgroConnect</p>
        <h1 className="text-lg font-semibold leading-tight">Derivapp</h1>
      </header>
      <section className="flex flex-1 flex-col items-center justify-center gap-2 px-6 text-center">
        <p className="text-base font-medium">Cuándo aplicar y hacia dónde va la deriva.</p>
        <p className="max-w-xs text-sm text-texto-suave">
          Proyecto base listo. Lo próximo es el mapa del lote.
        </p>
      </section>
    </main>
  );
}

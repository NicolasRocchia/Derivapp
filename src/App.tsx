import Mapa from "@/components/Mapa";

export default function App() {
  return (
    <div className="flex h-dvh flex-col bg-fondo text-texto">
      <header className="flex items-baseline gap-2 bg-primario px-4 py-2.5 text-white">
        <h1 className="text-base font-semibold leading-tight">Derivapp</h1>
        <p className="text-xs font-medium text-white/70">AgroConnect</p>
      </header>
      <main className="relative min-h-0 flex-1">
        <Mapa />
      </main>
    </div>
  );
}

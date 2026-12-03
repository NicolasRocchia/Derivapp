import { useState } from "react";
import { UNIDADES_DE_DOSIS, planDeCaldo } from "./caldo";
import type { DosisDeProducto, UnidadDeDosis } from "./caldo";
import { ESPACIO, cantidad, lecturaAmbigua, leerNumero, simple } from "./numeros";
import { cargasDeCaldo, litros } from "./textos";
import { BotonSecundario, Campo, Nota, Resultado, Seccion, esTexto, useGuardado } from "./ui";

interface ProductoCargado {
  id: number;
  nombre: string;
  dosis: string;
  unidad: UnidadDeDosis;
}

const EJEMPLO = { tanque: 3000, volumen: 80, hectareas: 100 };
const PRODUCTOS_DE_EJEMPLO: DosisDeProducto[] = [
  { nombre: "Producto A", dosis: 2, unidad: "L/ha" },
  { nombre: "Producto B", dosis: 150, unidad: "g/ha" },
];
const NADA = "-";

let siguienteId = 1;
const productoVacio = (): ProductoCargado => ({ id: siguienteId++, nombre: "", dosis: "", unidad: "L/ha" });

function leerProductos(productos: ProductoCargado[]): { dosis: DosisDeProducto[]; problema: string | null } {
  const dosis: DosisDeProducto[] = [];
  let problema: string | null = null;
  productos.forEach((producto, i) => {
    const tieneNombre = producto.nombre.trim() !== "";
    const tieneDosis = producto.dosis.trim() !== "";
    if (!tieneNombre && !tieneDosis) return;

    // Un producto a medio cargar no se saltea: una receta sin él parecería completa.
    const nombre = tieneNombre ? producto.nombre.trim() : `Producto ${i + 1}`;
    const valor = leerNumero(producto.dosis);
    if (!tieneDosis) problema ??= `Falta la dosis de ${nombre}.`;
    else if (valor === null || valor <= 0) problema ??= `Revisá la dosis de ${nombre}: no es una cantidad válida.`;
    else dosis.push({ nombre, dosis: valor, unidad: producto.unidad });
  });
  return { dosis, problema };
}

export default function PantallaCaldo() {
  const [tanqueTexto, setTanqueTexto] = useGuardado("derivapp-caldo-tanque", esTexto, "");
  const [volumenTexto, setVolumenTexto] = useGuardado("derivapp-caldo-volumen", esTexto, "");
  const [hectareasTexto, setHectareasTexto] = useState("");
  const [productos, setProductos] = useState<ProductoCargado[]>(() => [productoVacio()]);

  const cambiarProducto = (id: number, cambios: Partial<ProductoCargado>) =>
    setProductos((actuales) => actuales.map((p) => (p.id === id ? { ...p, ...cambios } : p)));

  const leidos = leerProductos(productos);
  let problema = leidos.problema;
  const tanquePropio = leerNumero(tanqueTexto);
  const volumenPropio = leerNumero(volumenTexto);
  const hectareasPropias = leerNumero(hectareasTexto);
  const tanque = tanquePropio ?? EJEMPLO.tanque;
  const volumen = volumenPropio ?? EJEMPLO.volumen;
  const hectareas = hectareasPropias ?? EJEMPLO.hectareas;

  // Hasta que haya una receta propia completa se muestra un ejemplo: la pantalla enseña qué va a responder.
  const esEjemplo =
    problema === null && !(tanquePropio !== null && volumenPropio !== null && hectareasPropias !== null && leidos.dosis.length > 0);
  const dosis = problema === null && leidos.dosis.length === 0 ? PRODUCTOS_DE_EJEMPLO : leidos.dosis;

  const plan = planDeCaldo(tanque, volumen, hectareas, dosis);
  if (plan?.productosExcedenElVolumen) {
    problema ??=
      "Los productos líquidos suman más que el caldo. Con esas dosis y ese volumen por hectárea, la mezcla no entra en el tanque.";
  }

  const maquina = `tanque de ${simple(tanque)}${ESPACIO}L, ${simple(volumen)}${ESPACIO}L/ha y ${simple(hectareas)}${ESPACIO}ha`;

  return (
    <div className="space-y-4">
      <Seccion titulo="La máquina">
        <div className="grid gap-2 sm:grid-cols-3">
          <Campo titulo="Tanque" unidad="L" ejemplo="ej. 3000" valor={tanqueTexto} alCambiar={setTanqueTexto} />
          <Campo titulo="Volumen" unidad="L/ha" ejemplo="ej. 80" valor={volumenTexto} alCambiar={setVolumenTexto} />
          <Campo titulo="Superficie" unidad="ha" ejemplo="ej. 100" valor={hectareasTexto} alCambiar={setHectareasTexto} />
        </div>
      </Seccion>

      <Seccion titulo="Productos">
        {productos.map((producto, i) => (
          <div key={producto.id} className="space-y-2 border-t border-slate-200 pt-3 first:border-t-0 first:pt-0">
            <div className="grid grid-cols-[1fr_7rem] gap-2">
              <input
                type="text"
                value={producto.nombre}
                placeholder="Nombre del producto"
                aria-label={`Nombre del producto ${i + 1}`}
                onChange={(evento) => cambiarProducto(producto.id, { nombre: evento.target.value })}
                className="min-h-12 min-w-0 rounded-lg border border-slate-300 px-3 text-base outline-none focus:ring-2 focus:ring-primario/40"
              />
              <input
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={producto.dosis}
                placeholder="Dosis"
                aria-label={`Dosis del producto ${i + 1}, en ${producto.unidad}`}
                onChange={(evento) => cambiarProducto(producto.id, { dosis: evento.target.value.replace(/[^\d.,]/g, "") })}
                className="min-h-12 min-w-0 rounded-lg border border-slate-300 px-3 text-base outline-none focus:ring-2 focus:ring-primario/40"
              />
            </div>
            {lecturaAmbigua(producto.dosis) && (
              <p className="text-xs font-medium text-precaucion">{lecturaAmbigua(producto.dosis)}</p>
            )}
            <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6" role="group" aria-label={`Unidad de la dosis del producto ${i + 1}`}>
              {UNIDADES_DE_DOSIS.map((unidad) => (
                <button
                  key={unidad}
                  type="button"
                  aria-pressed={producto.unidad === unidad}
                  onClick={() => cambiarProducto(producto.id, { unidad })}
                  className={`min-h-9 rounded-full border px-2 text-sm font-semibold ${
                    producto.unidad === unidad ? "border-primario bg-primario text-white" : "border-primario/30 text-primario"
                  }`}
                >
                  {unidad}
                </button>
              ))}
            </div>
            {productos.length > 1 && (
              <button
                type="button"
                onClick={() => setProductos((actuales) => actuales.filter((p) => p.id !== producto.id))}
                className="min-h-9 text-sm font-semibold text-no"
              >
                Quitar producto
              </button>
            )}
          </div>
        ))}
        <BotonSecundario onClick={() => setProductos((actuales) => [...actuales, productoVacio()])}>Agregar producto</BotonSecundario>
      </Seccion>

      {plan && problema && (
        <p role="alert" className="rounded-xl border-l-4 border-no bg-no/10 px-4 py-3 text-sm font-medium">
          {problema}
        </p>
      )}

      {plan && !problema && (
        <Resultado titulo={esEjemplo ? `Ejemplo: ${maquina}` : "Cuánto poner"} ejemplo={esEjemplo}>
          <div>
            <p className="text-lg leading-snug font-semibold">{cargasDeCaldo(plan)}</p>
            <p className="text-sm text-texto-suave">
              {simple(plan.litrosTotales, 1)}
              {ESPACIO}L de caldo. Cada tanque lleno cubre {simple(plan.hectareasPorTanque)}
              {ESPACIO}ha.
            </p>
          </div>
          {esEjemplo && (
            <Nota>Es un ejemplo. Cargá tu máquina, la superficie y al menos un producto para ver tu receta.</Nota>
          )}
          <TablaDeCaldo plan={plan} />
          <Nota>El agua es aproximada: descuenta los productos líquidos, no los sólidos. Respetá la receta y la etiqueta.</Nota>
        </Resultado>
      )}
    </div>
  );
}

function TablaDeCaldo({ plan }: { plan: NonNullable<ReturnType<typeof planDeCaldo>> }) {
  const hayLlenos = plan.tanquesLlenos > 0;
  const hayUltimo = plan.litrosUltimoTanque > 0;
  const columnaLlenos = plan.tanquesLlenos > 1 ? `Por tanque lleno (×${plan.tanquesLlenos})` : "Por tanque lleno";
  const CELDA = "px-2 py-2 text-right tabular-nums";

  return (
    <div className="-mx-1 overflow-x-auto">
      <table className="w-full min-w-[20rem] text-sm">
        <thead>
          <tr className="text-xs text-texto-suave">
            <th className="px-2 py-1 text-left font-semibold">Producto</th>
            <th className="px-2 py-1 text-right font-semibold">{columnaLlenos}</th>
            <th className="px-2 py-1 text-right font-semibold">Último</th>
            <th className="px-2 py-1 text-right font-semibold">Total</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200">
          {plan.productos.map((p, i) => (
            <tr key={i}>
              <td className="px-2 py-2 font-medium">{p.nombre}</td>
              <td className={`${CELDA} font-semibold`}>{hayLlenos ? cantidad(p.porTanqueLleno, p.unidad) : NADA}</td>
              <td className={CELDA}>{hayUltimo ? cantidad(p.ultimoTanque, p.unidad) : NADA}</td>
              <td className={CELDA}>{cantidad(p.total, p.unidad)}</td>
            </tr>
          ))}
          <tr>
            <td className="px-2 py-2 font-medium text-gota">Agua</td>
            <td className={`${CELDA} font-semibold`}>{hayLlenos ? litros(plan.aguaPorTanqueLleno) : NADA}</td>
            <td className={CELDA}>{hayUltimo ? litros(plan.aguaUltimoTanque) : NADA}</td>
            <td className={CELDA}>{litros(plan.tanquesLlenos * plan.aguaPorTanqueLleno + plan.aguaUltimoTanque)}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

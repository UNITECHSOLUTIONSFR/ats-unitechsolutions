import { describe, expect, it, vi } from "vitest";

// Faux accès : enregistre les écritures demandées à la base.
const ecritures: { table: string; valeurs: unknown; id?: unknown }[] = [];
function table(nom: string) {
  const q: Record<string, unknown> = {};
  let valeurs: unknown = null;
  Object.assign(q, {
    select: () => q, eq: (_c: string, v: unknown) => { if (valeurs) ecritures.push({ table: nom, valeurs, id: v }); valeurs = null; return q; },
    update: (v: unknown) => { valeurs = v; return q; }, insert: (v: unknown) => { ecritures.push({ table: nom, valeurs: v }); return Promise.resolve({}); },
    maybeSingle: () => Promise.resolve({ data: nom === "alertes" ? { document_id: "d0000000-0000-0000-0000-000000000001" } : null }),
  });
  return q;
}
vi.mock("next/cache", () => ({ revalidatePath: () => undefined, updateTag: () => undefined }));
vi.mock("@/lib/acces", () => ({ exigerUtilisateur: async () => ({ utilisateur: { id: "u1" }, supabase: { from: table } }) }));

describe("Cas à vérifier : boutons à choix (29/11/2026)", () => {
  it("« Rattacher à … » rattache le CV à la fiche choisie (choix lié au bouton)", async () => {
    const { rattacherCVChoix } = await import("@/lib/alertes/actions");
    const alerte = "a0000000-0000-0000-0000-000000000001", fiche = "f0000000-0000-0000-0000-000000000002";
    await rattacherCVChoix(`${alerte}:${fiche}`, new FormData());
    expect(ecritures.find((e) => e.table === "documents")?.valeurs).toEqual({ consultant_id: fiche });
    expect(ecritures.find((e) => e.table === "alertes")?.id).toBe(alerte);
  });
});

import { useEffect, useState } from "react";
import { Bell, Plus, Trash2 } from "lucide-react";
import { api, type WebhookItem } from "../api/client";

export function WebhooksPage() {
  const [hooks, setHooks] = useState<WebhookItem[]>([]);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function loadHooks() {
    try {
      const list = await api.getWebhooks();
      setHooks(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error cargando webhooks.");
    }
  }

  useEffect(() => {
    loadHooks();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await api.createWebhook({ name, url, active: true });
      setName("");
      setUrl("");
      await loadHooks();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleHook(hook: WebhookItem) {
    await api.updateWebhook(hook.id, { active: !hook.active });
    await loadHooks();
  }

  async function deleteHook(hook: WebhookItem) {
    if (!window.confirm(`¿Eliminar el webhook "${hook.name}"?`)) return;
    await api.deleteWebhook(hook.id);
    await loadHooks();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-[#EDF2F7]">
          Alertas por Webhook
        </h1>
        <p className="text-sm text-[#8B9BB0]">
          PulseWatch envía eventos JSON (`monitor.down` y `monitor.recovered`) automáticamente ante caídas o recuperaciones.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-[#F43F5E]/40 bg-[#2D1219] px-4 py-2.5 text-xs text-[#FB7185]">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-4">
          <section className="rounded-lg border border-[#2A3441] bg-[#161B22] divide-y divide-[#2A3441]">
            {hooks.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#8B9BB0]">
                Aún no hay webhooks configurados.
              </div>
            ) : (
              hooks.map((hook) => (
                <div
                  key={hook.id}
                  className="p-4 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Bell className="h-3.5 w-3.5 text-[#38BDF8]" />
                      <span className="text-sm font-medium text-[#EDF2F7]">
                        {hook.name}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                          hook.active
                            ? "bg-[#0D2818] text-[#4ADE80]"
                            : "bg-[#1E293B] text-[#8B9BB0]"
                        }`}
                      >
                        {hook.active ? "Activo" : "Inactivo"}
                      </span>
                    </div>
                    <p className="mt-1 font-mono text-xs text-[#8B9BB0] truncate">
                      {hook.url}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleHook(hook)}
                      className="rounded-md border border-[#2A3441] bg-[#0D1117] px-2.5 py-1 text-xs text-[#EDF2F7] hover:border-[#38BDF8]"
                    >
                      {hook.active ? "Desactivar" : "Activar"}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteHook(hook)}
                      className="p-1.5 text-[#8B9BB0] hover:text-[#F43F5E]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </section>

          <section className="rounded-lg border border-[#2A3441] bg-[#161B22] p-4 space-y-2">
            <h2 className="text-xs font-semibold text-[#EDF2F7]">
              Formato del payload enviado
            </h2>
            <pre className="rounded-md bg-[#0D1117] border border-[#2A3441] p-3 font-mono text-xs text-[#38BDF8] overflow-x-auto">
{`{
  "event": "monitor.down",
  "monitor": "API Principal Gateway",
  "url": "https://api.example.com/health",
  "error": "Código HTTP 503 (esperado 200)",
  "timestamp": "2026-12-16T14:30:00+00:00"
}`}
            </pre>
          </section>
        </div>

        <form
          onSubmit={handleCreate}
          className="lg:col-span-5 rounded-lg border border-[#2A3441] bg-[#161B22] p-5 space-y-3.5"
        >
          <h2 className="text-sm font-semibold text-[#EDF2F7]">
            Agregar destino Webhook
          </h2>
          <div>
            <label className="block text-xs font-medium text-[#EDF2F7] mb-1">
              Nombre *
            </label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej. Discord Alertas"
              className="w-full rounded-md border border-[#2A3441] bg-[#0D1117] px-3 py-2 text-sm text-[#EDF2F7] focus:border-[#38BDF8] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#EDF2F7] mb-1">
              URL HTTPS del Webhook *
            </label>
            <input
              required
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://hooks.slack.com/services/..."
              className="w-full rounded-md border border-[#2A3441] bg-[#0D1117] px-3 py-2 text-xs font-mono text-[#EDF2F7] focus:border-[#38BDF8] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-md bg-[#38BDF8] px-4 py-2 text-xs font-semibold text-[#0D1117] hover:bg-[#0EA5E9] disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{saving ? "Guardando..." : "Guardar webhook"}</span>
          </button>
        </form>
      </div>
    </div>
  );
}

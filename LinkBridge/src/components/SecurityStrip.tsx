import { Lock, ShieldCheck, Zap } from "lucide-react";

export function SecurityStrip() {
  return (
    <section className="card security-strip" aria-label="Security posture">
      <div className="security-pill">
        <ShieldCheck size={14} className="security-pill__icon" aria-hidden="true" />
        <span>Sandbox ON</span>
      </div>
      <div className="security-pill">
        <Lock size={14} className="security-pill__icon" aria-hidden="true" />
        <span>CSP Strict</span>
      </div>
      <div className="security-pill">
        <Zap size={14} className="security-pill__icon" aria-hidden="true" />
        <span>Rate Limited</span>
      </div>
    </section>
  );
}

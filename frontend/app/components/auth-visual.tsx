import type { CSSProperties } from "react";
import { AuthBrand } from "./auth-brand";

export function AuthVisual() {
  const bars = [38, 62, 48, 78, 55, 82, 68];

  return (
    <section className="auth-art" aria-label="DocuTrace knowledge preview">
      <div className="art-glow" />
      <AuthBrand />
      <p className="art-kicker">Your knowledge, answers and documents in one place</p>
      <h2>
        Manage
        <br />
        your knowledge
      </h2>

      <div className="document-phone" aria-hidden="true">
        <div className="phone-side" />
        <div className="phone-screen">
          <div className="phone-top">
            <span>Knowledge</span>
            <span className="phone-status" />
          </div>
          <div className="document-preview">
            <div className="document-page">
              <div className="document-title">Research report</div>
              <div className="document-line wide" />
              <div className="document-line" />
              <div className="document-grid">
                {bars.map((height, index) => (
                  <span
                    key={index}
                    style={{ "--bar-height": `${height}%` } as CSSProperties}
                  />
                ))}
              </div>
            </div>
          </div>
          <div className="phone-nav">
            <span />
            <span className="active" />
            <span />
          </div>
        </div>
      </div>
    </section>
  );
}

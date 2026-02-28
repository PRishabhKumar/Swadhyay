import { SignUp } from "@clerk/clerk-react";
import "./styles/AuthPages.css";

function SignUpPage() {
  return (
    <div className="auth-container">
      <div className="auth-glow-1"></div>
      <div className="auth-glow-2"></div>

      <div className="auth-card-wrapper">
        <SignUp
          routing="path"
          path="/sign-up"
          forceRedirectUrl="/home"
          signInUrl="/sign-in"
          appearance={{
            elements: {
              rootBox: "clerk-root-box",
              card: "clerk-card",
              headerTitle: "clerk-header-title",
              headerSubtitle: "clerk-header-subtitle",
              socialButtonsBlockButton: "clerk-social-buttons-button",
              dividerLine: "clerk-divider-line",
              dividerText: "clerk-divider-text",
              formFieldLabel: "clerk-form-field-label",
              formFieldInput: "clerk-form-field-input",
              formButtonPrimary: "clerk-form-button-primary",
              footer: "clerk-footer",
              footerActionText: "clerk-footer-action-text",
              footerActionLink: "clerk-footer-action-link",
              identityPreviewText: "clerk-identity-preview-text",
              identityPreviewEditButton: "clerk-identity-preview-edit-button",
              formFieldInputShowPasswordButton: "clerk-text-muted",
              alert: "clerk-alert",
              alertText: "clerk-alert-text",
              otpCodeFieldInput: "clerk-otp-input",
            },
          }}
        />
      </div>
    </div>
  );
}

export default SignUpPage;

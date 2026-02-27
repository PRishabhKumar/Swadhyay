import { SignIn } from "@clerk/clerk-react";

function SignInPage() {
    return ( 
        <div className="mainContentContainer">
            <SignIn routing="path" path="/sign-in" forceRedirectUrl="/home" signUpUrl="/sign-up" />
        </div>
    );
}

export default SignInPage;
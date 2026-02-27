import { SignUp } from "@clerk/clerk-react";

function SignUpPage() {
    return ( 
        <div className="mainContentContainer">
            <SignUp routing="path" path="/sign-up" forceRedirectUrl="/home" signInUrl="/sign-in" />
        </div>
    );
}

export default SignUpPage;
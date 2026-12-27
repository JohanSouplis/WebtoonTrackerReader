import { installChrome } from '../../platform/gateways/fake-chrome.fixture';

type SignIn = { readonly url: string; readonly interactive?: boolean };

export const REDIRECT = 'https://extension.chromiumapp.org/';

export const useSignIn = (
  redirectOf: (signIn: URL) => string | Error,
): SignIn[] => {
  const opened: SignIn[] = [];
  installChrome({
    identity: {
      getRedirectURL: () => REDIRECT,
      launchWebAuthFlow: async (signIn: SignIn) => {
        opened.push(signIn);
        const redirect = redirectOf(new URL(signIn.url));
        if (redirect instanceof Error) {
          throw redirect;
        }
        return redirect;
      },
    },
  });
  return opened;
};

import { ConnectionFailure } from '../domain/list-account';

type SignInAnswer =
  | { readonly kind: 'answered'; readonly parameters: URLSearchParams }
  | { readonly kind: ConnectionFailure };

const answerOf = (redirect: string): SignInAnswer => {
  const { searchParams, hash } = new URL(redirect);
  const parameters = new URLSearchParams([
    ...searchParams,
    ...new URLSearchParams(hash.slice(1)),
  ]);
  switch (parameters.get('error')) {
    case null:
      return { kind: 'answered', parameters };
    case 'access_denied':
      return { kind: 'cancelled' };
    default:
      return { kind: 'failed' };
  }
};

export const signIn = async (url: string): Promise<SignInAnswer> => {
  try {
    const redirect = await chrome.identity.launchWebAuthFlow({
      url,
      interactive: true,
    });
    return redirect ? answerOf(redirect) : { kind: 'failed' };
  } catch (error) {
    return {
      kind: String(error).includes('did not approve') ? 'cancelled' : 'failed',
    };
  }
};

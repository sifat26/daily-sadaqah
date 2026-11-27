const fs = require('fs');
const target = 'apps/web/app/login/page.tsx';
const src = fs.readFileSync(target, 'utf8');

const startMarker = '  // Handle Google 1-Click Login';
const endMarker = '\n  return (\n';
const start = src.indexOf(startMarker);
const end = src.indexOf(endMarker, start);
if (start < 0 || end < 0) {
  console.error('markers not found', start, end);
  process.exit(1);
}

const replacement = `  // Handle Google 1-Click Login
  async function handleGoogleLogin() {
    setError(null);
    const google = (window as { google?: any }).google;
    const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

    // Without a client id (or before the Google script loads) we refuse instead
    // of asking the visitor to type an e-mail: the API verifies Google's ID-token
    // signature, so a self-declared address can never sign anyone in.
    if (!google || !clientId) {
      setError('Google সাইন-ইন এই মুহূর্তে কনফিগার করা নেই। অনুগ্রহ করে মোবাইল নম্বর ও পিন দিয়ে প্রবেশ করুন।');
      return;
    }

    setGoogleLoading(true);
    try {
      google.accounts.id.initialize({
        client_id: clientId,
        callback: async (response: { credential?: string }) => {
          if (!response.credential) {
            setError('গুগল ক্রেডেনশিয়াল পাওয়া যায়নি। আবার চেষ্টা করুন।');
            return;
          }
          try {
            const res = await apiRequest<{ user: { id: string; role: string } }>('/auth/google', {
              method: 'POST',
              body: JSON.stringify({ credential: response.credential }),
            });
            if (!res.success) {
              setError(res.error?.message || 'গুগল ভেরিফিকেশন ব্যর্থ হয়েছে।');
              return;
            }
            window.location.href = resolveRedirect(res.data.user.role);
          } catch {
            setError('গুগল সার্ভারে যোগাযোগ করা যায়নি।');
          }
        },
      });
      google.accounts.id.prompt();
    } catch {
      setError('গুগল সাইন-ইন শুরু করা যায়নি।');
    } finally {
      setGoogleLoading(false);
    }
  }
`;

const next = src.slice(0, start) + replacement + src.slice(end + 1);
fs.writeFileSync(target, next);
console.log('google handler replaced. old block chars:', end - start);

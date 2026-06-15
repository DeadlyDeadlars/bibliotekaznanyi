// Supabase disabled - not available in this environment
export const supabase = {
  auth: {
    signInWithOtp: async () => ({ error: new Error('disabled') }),
    verifyOtp: async () => ({ data: null, error: new Error('disabled') }),
  }
} as any;

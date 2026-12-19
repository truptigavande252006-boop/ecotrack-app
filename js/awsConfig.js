/**
 * EcoTrack - AWS Cloud Configuration & Auth Adapter (Phase 1 Stub)
 * ---------------------------------------------------------------------------
 * This module centralizes configuration placeholders for future AWS cloud
 * services so the application can transition seamlessly from localStorage
 * Demo Mode to a serverless AWS backend:
 *   - AWS Cognito (User Pools & Identity Pools) for authentication
 *   - Amazon API Gateway + AWS Lambda for RESTful endpoints
 *   - Amazon DynamoDB for persistent multi-device storage
 *
 * NOTE: In Phase 1 (Zero-Build Demo), `enabled` flags are false and all
 * operations run locally in the browser via `localStorage`.
 */

window.EcoTrack = window.EcoTrack || {};

(function (ns) {
  'use strict';

  const AWSConfig = {
    environment: 'local-demo',
    region: 'ap-south-1', // Mumbai region for low latency in India

    // AWS Cognito configuration placeholders
    cognito: {
      enabled: false,
      userPoolId: 'ap-south-1_XXXXXXXXX',
      userPoolWebClientId: 'XXXXXXXXXXXXXXXXXXXXXXXXXX',
      identityPoolId: 'ap-south-1:xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx',
      oauthDomain: 'ecotrack-demo.auth.ap-south-1.amazoncognito.com'
    },

    // API Gateway + Lambda endpoint placeholders
    apiGateway: {
      enabled: false,
      baseUrl: 'https://api-id.execute-api.ap-south-1.amazonaws.com/prod',
      endpoints: {
        appliances: '/v1/appliances',
        usageLogs: '/v1/usage-logs',
        monthlySummary: '/v1/analytics/summary',
        userProfile: '/v1/profile'
      }
    },

    // Amazon DynamoDB table schema references
    dynamoDB: {
      tables: {
        appliances: 'EcoTrack_Appliances',
        usageLogs: 'EcoTrack_UsageLogs',
        userProfiles: 'EcoTrack_UserProfiles'
      },
      partitionKey: 'userId',
      sortKey: 'recordId'
    }
  };

  /**
   * AuthService
   * Handles Demo Mode vs. Simulated Cloud Sign-In state in localStorage.
   * Replace `signIn` / `signOut` bodies with AWS Amplify or Cognito SDK calls
   * in the cloud deployment phase.
   */
  const AUTH_STORAGE_KEY = 'ecotrack_auth_session_v1';

  const DEFAULT_DEMO_SESSION = {
    mode: 'demo', // 'demo' | 'cloud'
    isAuthenticated: false,
    user: {
      userId: 'demo-indian-household-01',
      name: 'Aarav Sharma',
      email: 'aarav.demo@ecotrack.in',
      householdType: '2BHK Urban Apartment (Bengaluru)',
      provider: 'Local Demo Mode'
    }
  };

  const AuthService = {
    getSession() {
      try {
        const raw = localStorage.getItem(AUTH_STORAGE_KEY);
        if (!raw) return structuredCloneSafe(DEFAULT_DEMO_SESSION);
        const parsed = JSON.parse(raw);
        return {
          ...DEFAULT_DEMO_SESSION,
          ...parsed,
          user: { ...DEFAULT_DEMO_SESSION.user, ...(parsed.user || {}) }
        };
      } catch (err) {
        console.warn('[EcoTrack Auth] Failed to parse session, falling back to demo:', err);
        return structuredCloneSafe(DEFAULT_DEMO_SESSION);
      }
    },

    saveSession(session) {
      try {
        localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
      } catch (err) {
        console.error('[EcoTrack Auth] Failed to persist session:', err);
      }
      return session;
    },

    /**
     * Switches between Demo Mode and a simulated Cognito user session.
     * In production, this triggers Cognito Hosted UI / SRP authentication.
     */
    signInLocalPreview(email, name, householdType) {
      const cleanEmail = (email || '').trim() || 'resident@ecotrack.in';
      const cleanName = (name || '').trim() || cleanEmail.split('@')[0];
      const asciiEmail = cleanEmail.replace(/[^\x20-\x7E]/g, '') || 'user';
      const session = {
        mode: 'cloud',
        isAuthenticated: true,
        user: {
          userId: 'cognito-preview-' + btoa(asciiEmail).replace(/[^a-zA-Z0-9]/g, '').slice(0, 10),
          name: cleanName,
          email: cleanEmail,
          householdType: (householdType || '').trim() || 'Indian Household (Cloud Preview)',
          provider: 'AWS Cognito (Preview Stub)'
        }
      };
      return this.saveSession(session);
    },

    switchToDemoMode() {
      return this.saveSession(structuredCloneSafe(DEFAULT_DEMO_SESSION));
    }
  };

  function structuredCloneSafe(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  ns.AWSConfig = AWSConfig;
  ns.AuthService = AuthService;
})(window.EcoTrack);

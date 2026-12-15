import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { AuthUseCases } from '../../../application/auth/AuthUseCases';
import { WebAuthnUseCases } from '../../../application/auth/WebAuthnUseCases';
import { UserRole, UserStatus } from '../../../core/domain/user/User';
import { AuthenticatedRequest } from '../middlewares/authMiddleware';
import { resolveNetworkIdentity } from '../../utils/networkAccountability';

export const RegisterUserSchema = z.object({
  email: z.string().email().optional().or(z.literal('')),
  password: z.string().min(6),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  role: z.nativeEnum(UserRole).default(UserRole.PARENT),
  phone: z.string().optional(),
  schoolId: z.string().optional()
});

export const LoginUserSchema = z.object({
  email: z.string().optional(),
  phone: z.string().optional(),
  identifier: z.string().optional(),
  password: z.string().min(1, 'Password is required')
}).refine(data => !!((data.email && data.email.trim()) || (data.phone && data.phone.trim()) || (data.identifier && data.identifier.trim())), {
  message: 'Email or phone number is required'
});

export const RefreshTokenSchema = z.object({
  refreshToken: z.string().min(1)
});

export const AdminCreateUserSchema = z.object({
  email: z.string().email().optional().or(z.literal('')),
  password: z.string().min(6),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  role: z.nativeEnum(UserRole),
  phone: z.string().optional(),
  status: z.nativeEnum(UserStatus).optional(),
  schoolId: z.string().optional()
});

export const AdminUpdateUserSchema = z.object({
  email: z.string().email().optional().or(z.literal('')),
  firstName: z.string().min(1).optional(),
  lastName: z.string().min(1).optional(),
  phone: z.string().optional(),
  role: z.nativeEnum(UserRole).optional(),
  additionalRoles: z.array(z.nativeEnum(UserRole)).optional(),
  status: z.nativeEnum(UserStatus).optional(),
  schoolId: z.string().optional(),
  teacherProfile: z.object({
    employeeNumber: z.string().optional(),
    tscNumber: z.string().optional(),
    qualification: z.string().optional(),
    specialization: z.union([z.array(z.string()), z.string()]).optional(),
    department: z.string().optional(),
    employmentType: z.string().optional(),
    employmentStatus: z.string().optional()
  }).optional()
});

export const AdminSetStatusSchema = z.object({
  status: z.nativeEnum(UserStatus)
});

export const AdminResetPasswordSchema = z.object({
  newPassword: z.string().min(6).optional()
});

export const ChangePasswordSchema = z.object({
  currentPassword: z.string().optional(),
  newPassword: z.string().min(6, 'New password must be at least 6 characters long'),
  confirmPassword: z.string().optional()
});

export const ForgotPasswordSchema = z.object({
  email: z.string().optional(),
  phone: z.string().optional(),
  identifier: z.string().optional()
}).refine(data => !!((data.email && data.email.trim()) || (data.phone && data.phone.trim()) || (data.identifier && data.identifier.trim())), {
  message: 'Email or phone number is required'
});

export const ResetPasswordSchema = z.object({
  email: z.string().optional(),
  phone: z.string().optional(),
  identifier: z.string().optional(),
  resetCode: z.string().min(4, 'Reset verification code is required').optional(),
  code: z.string().min(4).optional(),
  token: z.string().min(4).optional(),
  newPassword: z.string().min(6, 'New password must be at least 6 characters long')
}).refine(data => !!((data.email && data.email.trim()) || (data.phone && data.phone.trim()) || (data.identifier && data.identifier.trim())), {
  message: 'Email or phone number is required'
}).refine(data => !!((data.resetCode && data.resetCode.trim()) || (data.code && data.code.trim()) || (data.token && data.token.trim())), {
  message: 'Reset verification code or token is required'
});


export const WebAuthnVerifyRegistrationSchema = z.object({
  response: z.any(),
  deviceLabel: z.string().optional(),
  deviceType: z.enum(['windows_hello', 'apple_biometrics', 'android_biometrics', 'fido2_key', 'platform_generic']).optional()
});

export const WebAuthnLoginOptionsSchema = z.object({
  identifier: z.string().optional()
});

export const WebAuthnVerifyLoginSchema = z.object({
  response: z.any()
});

export const WebAuthnUserStatusSchema = z.object({
  identifier: z.string().min(1, 'Identifier is required')
});

import { SystemLogUseCases } from '../../../application/system-logs/SystemLogUseCases';

export class AuthController {
  constructor(
    private readonly authUseCases: AuthUseCases,
    private readonly systemLogUseCases?: SystemLogUseCases,
    private readonly webAuthnUseCases?: WebAuthnUseCases
  ) {}

  public getSetupStatus = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const status = await this.authUseCases.getSetupStatus();
      return res.status(200).json({
        success: true,
        data: status
      });
    } catch (err) {
      next(err);
    }
  };

  public register = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await this.authUseCases.register(req.body);
      return res.status(201).json({
        success: true,
        message: 'User registered successfully',
        data: result
      });
    } catch (err) {
      next(err);
    }
  };

  public login = async (req: Request, res: Response, next: NextFunction) => {
    const attemptedId = req.body?.email || req.body?.phone || req.body?.identifier || '';
    try {
      console.log(`[Auth] Inbound login attempt for user: "${attemptedId}"`);
      const result = await this.authUseCases.login(req.body);
      console.log(`[Auth] Authenticated user: "${attemptedId}" as ${result.user.role}`);

      const identity = resolveNetworkIdentity(req);

      this.systemLogUseCases?.log({
        schoolId: result.user.schoolId,
        level: 'INFO',
        category: 'AUTH',
        action: 'USER_LOGIN',
        actorUserId: result.user.id,
        actorEmail: result.user.email || result.user.phone || attemptedId,
        actorRole: result.user.role,
        ipAddress: identity.ipAddress,
        macAddress: identity.macAddress,
        status: 'SUCCESS',
        details: `User ${result.user.email || result.user.phone} (${result.user.role}) logged in successfully [Device: ${identity.macAddress}]`,
        metadata: { userId: result.user.id, role: result.user.role, userAgent: identity.userAgent }
      }).catch(() => {});

      return res.status(200).json({
        success: true,
        message: 'Login successful',
        data: result
      });
    } catch (err: any) {
      console.warn(`[Auth] Login failed for "${attemptedId}": ${err.message}`);

      const identity = resolveNetworkIdentity(req);

      this.systemLogUseCases?.log({
        level: 'WARN',
        category: 'AUTH',
        action: 'LOGIN_FAILED',
        actorEmail: attemptedId,
        ipAddress: identity.ipAddress,
        macAddress: identity.macAddress,
        status: 'FAILED',
        details: `Failed login attempt for ${attemptedId}: ${err.message} [Device: ${identity.macAddress}]`,
        metadata: { attemptedIdentifier: attemptedId, error: err.message, userAgent: identity.userAgent }
      }).catch(() => {});

      next(err);
    }
  };

  public refresh = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await this.authUseCases.refreshToken(req.body.refreshToken);
      return res.status(200).json({
        success: true,
        data: result
      });
    } catch (err) {
      next(err);
    }
  };

  public getProfile = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const userId = req.user!.userId;
      const result = await this.authUseCases.getProfile(userId);
      return res.status(200).json({
        success: true,
        data: result
      });
    } catch (err) {
      next(err);
    }
  };

  public changePassword = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const userId = req.user!.userId;
      const result = await this.authUseCases.changePassword(userId, req.body);
      return res.status(200).json({
        success: true,
        message: 'Password changed successfully',
        data: result
      });
    } catch (err) {
      next(err);
    }
  };

  public forgotPassword = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const identifier = req.body.email || req.body.phone || req.body.identifier;
      const result = await this.authUseCases.requestPasswordReset(identifier);
      return res.status(200).json({
        success: true,
        message: result.message,
        debugCode: result.debugCode,
        debugToken: result.debugToken
      });
    } catch (err) {
      next(err);
    }
  };

  public verifyResetToken = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const email = String(req.query.email || req.query.identifier || '').trim();
      const token = String(req.query.token || req.query.resetCode || req.query.code || '').trim();
      if (!email || !token) {
        return res.status(400).json({
          success: false,
          valid: false,
          message: 'Email and reset token are required.'
        });
      }
      const result = await this.authUseCases.verifyResetToken(email, token);
      return res.status(200).json({
        success: result.valid,
        valid: result.valid,
        email: result.email,
        message: result.message
      });
    } catch (err) {
      next(err);
    }
  };

  public resetPassword = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const identifier = req.body.email || req.body.phone || req.body.identifier;
      const result = await this.authUseCases.resetPasswordWithCode({
        email: identifier,
        resetCode: req.body.resetCode || req.body.code,
        token: req.body.token,
        newPassword: req.body.newPassword
      });
      return res.status(200).json({
        success: true,
        message: result.message
      });
    } catch (err) {
      next(err);
    }
  };

  public listUsers = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const { role, search } = req.query;
      const schoolId = req.user?.schoolId;
      const users = await this.authUseCases.listUsers({
        schoolId: schoolId || undefined,
        role: role ? String(role) : undefined,
        search: search ? String(search) : undefined
      });
      return res.status(200).json({
        success: true,
        count: users.length,
        data: users
      });
    } catch (err) {
      next(err);
    }
  };

  public getUserById = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const user = await this.authUseCases.getUserById(req.params.id as string, req.user);
      return res.status(200).json({
        success: true,
        data: user
      });
    } catch (err) {
      next(err);
    }
  };

  public adminCreateUser = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      let schoolId = req.user?.schoolId;
      if (!schoolId) {
        schoolId = req.body.schoolId;
      } else if (req.body.schoolId && req.body.schoolId !== schoolId && req.user?.role !== UserRole.SUPER_ADMIN) {
        return res.status(403).json({ success: false, message: 'You are not authorized to create users for a different school.' });
      }
      const user = await this.authUseCases.adminCreateUser(
        {
          ...req.body,
          schoolId
        },
        req.user
      );
      return res.status(201).json({
        success: true,
        message: 'User account created successfully',
        data: user
      });
    } catch (err) {
      next(err);
    }
  };

  public adminUpdateUser = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const user = await this.authUseCases.adminUpdateUser(req.params.id as string, req.body, req.user);
      return res.status(200).json({
        success: true,
        message: 'User account updated successfully',
        data: user
      });
    } catch (err) {
      next(err);
    }
  };

  public adminSetStatus = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const user = await this.authUseCases.adminSetStatus(req.params.id as string, req.body.status, req.user);
      return res.status(200).json({
        success: true,
        message: `User status changed to ${req.body.status}`,
        data: user
      });
    } catch (err) {
      next(err);
    }
  };

  public adminResetPassword = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const result = await this.authUseCases.adminResetPassword(req.params.id as string, req.body.newPassword, req.user);
      return res.status(200).json({
        success: true,
        message: 'User password reset successfully',
        temporaryPassword: result.temporaryPassword,
        mustChangePassword: result.mustChangePassword,
        data: result
      });
    } catch (err) {
      next(err);
    }
  };

  public adminDeleteUser = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const targetUserId = req.params.id as string;
      if (req.user?.userId === targetUserId) {
        return res.status(400).json({
          success: false,
          message: 'Cannot delete your own active administrator account'
        });
      }
      await this.authUseCases.adminDeleteUser(targetUserId, req.user);
      return res.status(200).json({
        success: true,
        message: 'User account deleted successfully'
      });
    } catch (err) {
      next(err);
    }
  };
  public getWebAuthnRegistrationOptions = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      if (!this.webAuthnUseCases) {
        return res.status(501).json({ success: false, message: 'WebAuthn service not available' });
      }
      const origin = req.get('origin') || (req.headers.referer ? new URL(req.headers.referer).origin : undefined);
      const options = await this.webAuthnUseCases.generateRegistrationOptions(req.user!.userId, origin);
      return res.status(200).json({
        success: true,
        data: options
      });
    } catch (err) {
      next(err);
    }
  };

  public verifyWebAuthnRegistration = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      if (!this.webAuthnUseCases) {
        return res.status(501).json({ success: false, message: 'WebAuthn service not available' });
      }
      const origin = req.get('origin') || (req.headers.referer ? new URL(req.headers.referer).origin : undefined);
      const credential = await this.webAuthnUseCases.verifyRegistration({
        userId: req.user!.userId,
        response: req.body.response,
        deviceLabel: req.body.deviceLabel,
        deviceType: req.body.deviceType,
        requestOrigin: origin
      });

      const identity = resolveNetworkIdentity(req);
      this.systemLogUseCases?.log({
        level: 'INFO',
        category: 'AUTH',
        action: 'WEBAUTHN_REGISTER',
        actorUserId: req.user!.userId,
        actorEmail: req.user!.email,
        actorRole: req.user!.role,
        ipAddress: identity.ipAddress,
        macAddress: identity.macAddress,
        status: 'SUCCESS',
        details: `Registered biometric / passkey authenticator "${req.body.deviceLabel || 'New Authenticator'}" (${req.body.deviceType || 'generic'})`,
        metadata: { credentialId: credential.credentialId, deviceLabel: credential.deviceLabel }
      }).catch(() => {});

      return res.status(201).json({
        success: true,
        message: 'Biometric passkey device registered successfully',
        data: credential
      });
    } catch (err) {
      next(err);
    }
  };

  public getWebAuthnLoginOptions = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!this.webAuthnUseCases) {
        return res.status(501).json({ success: false, message: 'WebAuthn service not available' });
      }
      const origin = req.get('origin') || (req.headers.referer ? new URL(req.headers.referer).origin : undefined);
      const identifier = (req.body?.identifier || req.query?.identifier || '') as string;
      const result = await this.webAuthnUseCases.generateAuthenticationOptions({
        identifier: identifier || undefined,
        requestOrigin: origin
      });
      return res.status(200).json({
        success: true,
        data: result
      });
    } catch (err) {
      next(err);
    }
  };

  public verifyWebAuthnLogin = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!this.webAuthnUseCases) {
        return res.status(501).json({ success: false, message: 'WebAuthn service not available' });
      }
      const origin = req.get('origin') || (req.headers.referer ? new URL(req.headers.referer).origin : undefined);
      const result = await this.webAuthnUseCases.verifyAuthentication({
        response: req.body.response,
        requestOrigin: origin
      });

      const identity = resolveNetworkIdentity(req);
      this.systemLogUseCases?.log({
        schoolId: result.user.schoolId,
        level: 'INFO',
        category: 'AUTH',
        action: 'USER_LOGIN_WEBAUTHN',
        actorUserId: result.user.id,
        actorEmail: result.user.email || result.user.phone,
        actorRole: result.user.role,
        ipAddress: identity.ipAddress,
        macAddress: identity.macAddress,
        status: 'SUCCESS',
        details: `User ${result.user.email || result.user.phone} (${result.user.role}) logged in via Biometric / Passkey authenticator [Device: ${identity.macAddress}]`,
        metadata: { userId: result.user.id, role: result.user.role, userAgent: identity.userAgent }
      }).catch(() => {});

      return res.status(200).json({
        success: true,
        message: 'Biometric authentication successful',
        data: result
      });
    } catch (err) {
      next(err);
    }
  };

  public listWebAuthnCredentials = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      if (!this.webAuthnUseCases) {
        return res.status(501).json({ success: false, message: 'WebAuthn service not available' });
      }
      const credentials = await this.webAuthnUseCases.listUserCredentials(req.user!.userId);
      return res.status(200).json({
        success: true,
        data: credentials
      });
    } catch (err) {
      next(err);
    }
  };

  public deleteWebAuthnCredential = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      if (!this.webAuthnUseCases) {
        return res.status(501).json({ success: false, message: 'WebAuthn service not available' });
      }
      const credentialId = req.params.credentialId as string;
      const deleted = await this.webAuthnUseCases.deleteUserCredential(req.user!.userId, credentialId);
      if (!deleted) {
        return res.status(404).json({
          success: false,
          message: 'Authenticator credential not found or already deleted'
        });
      }

      const identity = resolveNetworkIdentity(req);
      this.systemLogUseCases?.log({
        level: 'INFO',
        category: 'AUTH',
        action: 'WEBAUTHN_DELETE',
        actorUserId: req.user!.userId,
        actorEmail: req.user!.email,
        actorRole: req.user!.role,
        ipAddress: identity.ipAddress,
        macAddress: identity.macAddress,
        status: 'SUCCESS',
        details: `Removed registered biometric passkey credential ID ${req.params.credentialId}`
      }).catch(() => {});

      return res.status(200).json({
        success: true,
        message: 'Registered authenticator removed successfully'
      });
    } catch (err) {
      next(err);
    }
  };

  public checkWebAuthnUserStatus = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!this.webAuthnUseCases) {
        return res.status(501).json({ success: false, message: 'WebAuthn service not available' });
      }
      const identifier = (req.body?.identifier || req.query?.identifier || '') as string;
      const status = await this.webAuthnUseCases.checkUserStatus(identifier);
      return res.status(200).json({
        success: true,
        data: status
      });
    } catch (err) {
      next(err);
    }
  };

}

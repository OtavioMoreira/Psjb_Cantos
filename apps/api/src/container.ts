import path from "node:path";
import { ActivateUserAction } from "./actions/admin/ActivateUserAction.js";
import { ListUsersAction } from "./actions/admin/ListUsersAction.js";
import {
  AdminUpdateUserAction,
  BlockUserAction,
  DeleteUserAction,
  ResetUserPasswordAction,
  UnblockUserAction,
} from "./actions/admin/AdminUserActions.js";
import { BulkInviteAction, InviteUserAction, ResendInviteAction, SendResetLinkAction } from "./actions/admin/AdminEmailActions.js";
import { ChangePasswordAction } from "./actions/auth/ChangePasswordAction.js";
import { RequestPasswordResetAction, ResetPasswordAction } from "./actions/auth/PasswordResetActions.js";
import { ConfirmEmailChangeAction, RequestEmailChangeAction } from "./actions/users/ChangeEmailActions.js";
import { UpdateMeAction } from "./actions/users/UpdateMeAction.js";
import { LoginAction } from "./actions/auth/LoginAction.js";
import { ResendLoginCodeAction, VerifyLoginCodeAction } from "./actions/auth/TwoFactorActions.js";
import { LogoutAction } from "./actions/auth/LogoutAction.js";
import { RefreshSessionAction } from "./actions/auth/RefreshSessionAction.js";
import { CreateUserAction } from "./actions/users/CreateUserAction.js";
import { GetMeAction } from "./actions/users/GetMeAction.js";
import { SearchUsersAction } from "./actions/users/SearchUsersAction.js";
import {
  CreateMassAction,
  DeleteMassAction,
  DuplicateMassAction,
  GetMassAction,
  LeaveMassAction,
  ListMassesAction,
  ListSuggestedMassesAction,
  ShareMassAction,
  UpdateMassAction,
} from "./actions/masses/MassActions.js";
import { CreateShareLinkAction, JoinMassAction, RevokeShareLinkAction } from "./actions/masses/ShareLinkActions.js";
import {
  CreateSongAction,
  DeleteSongAction,
  GetSongAction,
  ListSongsAction,
  RemoveSongFileAction,
  UpdateSongAction,
  UploadSongFileAction,
} from "./actions/songs/SongActions.js";
import { AttachSongUploadAction, CreateSongUploadAction } from "./actions/songs/DirectUploadActions.js";
import {
  AttachGospelUploadAction,
  CreateGospelAction,
  CreateGospelUploadAction,
  DeleteGospelAction,
  GetGospelAction,
  ListGospelsAction,
  UpdateGospelAction,
  UploadGospelPdfAction,
} from "./actions/gospels/GospelActions.js";
import { PgGospelRepository } from "./repositories/PgGospelRepository.js";
import { GetSiteStatusAction, PublishSiteAction } from "./actions/songs/PublishSiteAction.js";
import { PgSiteStateRepository } from "./repositories/PgSiteStateRepository.js";
import { CleanupAction } from "./actions/maintenance/CleanupAction.js";
import { AuditTargetLabelAction, ListAuditAction, RecordAuditAction } from "./actions/admin/AuditActions.js";
import { PgAuditRepository } from "./repositories/PgAuditRepository.js";
import { PgRateLimitCounter } from "./repositories/PgRateLimitCounter.js";
import { CaptchaVerifier, DisabledHumanVerifier } from "./services/CaptchaVerifier.js";
import { PgMaintenanceRepository } from "./repositories/PgMaintenanceRepository.js";
import { ImportPsalmsAction, ListImportsAction, ResolveImportAction } from "./actions/imports/ImportPsalmsActions.js";
import { DioceseMontenegroSource } from "./services/DioceseMontenegroSource.js";
import { UnpdfReader } from "./services/UnpdfReader.js";
import { PgImportRepository } from "./repositories/PgImportRepository.js";
import { DeployHookPublisher } from "./services/DeployHookPublisher.js";
import { CreateFlagAction, DeleteFlagAction, ListFlagsAction, UpdateFlagAction } from "./actions/songs/FlagActions.js";
import { CreateMovementAction, DeleteMovementAction, ListMovementsAction, RenameMovementAction } from "./actions/movements/MovementActions.js";
import type { Env } from "./config/env.js";
import { createPool, type Pool } from "./database/pool.js";
import type {
  AuthTokenRepository,
  Clock,
  EmailSender,
  FileStorage,
  FlagRepository,
  GospelRepository,
  MassRepository,
  MovementRepository,
  PasswordHasher,
  SessionRepository,
  SitePublisher,
  SongRepository,
  TokenService,
  TrustedDeviceRepository,
  UserRepository,
  ImportRepository,
  MaintenanceRepository,
  SiteStateRepository,
  AuditRepository,
  RateLimitCounter,
  HumanVerifier,
  PdfReader,
  PsalmSource,
} from "./interfaces/index.js";
import { PgAuthTokenRepository } from "./repositories/PgAuthTokenRepository.js";
import { PgTrustedDeviceRepository } from "./repositories/PgTrustedDeviceRepository.js";
import { ConsoleEmailSender } from "./services/ConsoleEmailSender.js";
import { ResendEmailSender } from "./services/ResendEmailSender.js";
import { PgFlagRepository } from "./repositories/PgFlagRepository.js";
import { PgSongRepository } from "./repositories/PgSongRepository.js";
import { PgMassRepository } from "./repositories/PgMassRepository.js";
import { PgMovementRepository } from "./repositories/PgMovementRepository.js";
import { PgSessionRepository } from "./repositories/PgSessionRepository.js";
import { PgUserRepository } from "./repositories/PgUserRepository.js";
import { Argon2PasswordHasher } from "./services/Argon2PasswordHasher.js";
import { JoseTokenService } from "./services/JoseTokenService.js";
import { LocalDiskStorage } from "./services/LocalDiskStorage.js";
import { VercelBlobStorage } from "./services/VercelBlobStorage.js";

/** Adaptadores (lado de fora do hexágono). Nos testes, trocados por versões em memória. */
export interface Adapters {
  users: UserRepository;
  sessions: SessionRepository;
  authTokens: AuthTokenRepository;
  trustedDevices: TrustedDeviceRepository;
  email: EmailSender;
  movements: MovementRepository;
  masses: MassRepository;
  songs: SongRepository;
  gospels: GospelRepository;
  flags: FlagRepository;
  site: SitePublisher;
  psalmSource: PsalmSource;
  pdf: PdfReader;
  imports: ImportRepository;
  maintenance: MaintenanceRepository;
  siteState: SiteStateRepository;
  audit: AuditRepository;
  /** Limite de tentativas e senhas erradas no login (Postgres; em memória nos testes). */
  rateLimits: RateLimitCounter;
  captcha: HumanVerifier;
  hasher: PasswordHasher;
  tokens: TokenService;
  storage: FileStorage;
  clock: Clock;
}

export function buildContainer(env: Env, adapters: Adapters) {
  const ttl = { shortDays: env.REFRESH_TTL_SHORT_DAYS, longDays: env.REFRESH_TTL_LONG_DAYS };
  const deps = { ...adapters, ttl, appUrl: env.APP_URL, twoFactor: env.loginTwoFactor };
  const inviteUser = new InviteUserAction(deps);
  return {
    env,
    tokens: adapters.tokens,
    rateLimits: adapters.rateLimits,
    actions: {
      login: new LoginAction(deps),
      verifyLoginCode: new VerifyLoginCodeAction(deps),
      resendLoginCode: new ResendLoginCodeAction(deps),
      refresh: new RefreshSessionAction(deps),
      logout: new LogoutAction(deps),
      createUser: new CreateUserAction(deps),
      getMe: new GetMeAction(deps),
      updateMe: new UpdateMeAction(deps),
      requestEmailChange: new RequestEmailChangeAction(deps),
      confirmEmailChange: new ConfirmEmailChangeAction(deps),
      changePassword: new ChangePasswordAction(deps),
      requestPasswordReset: new RequestPasswordResetAction(deps),
      resetPassword: new ResetPasswordAction(deps),
      listUsers: new ListUsersAction(deps),
      activateUser: new ActivateUserAction(deps),
      adminUpdateUser: new AdminUpdateUserAction(deps),
      blockUser: new BlockUserAction(deps),
      unblockUser: new UnblockUserAction(deps),
      deleteUser: new DeleteUserAction(deps),
      resetUserPassword: new ResetUserPasswordAction(deps),
      inviteUser,
      bulkInvite: new BulkInviteAction(inviteUser, env.NODE_ENV === "production" ? 600 : 0),
      resendInvite: new ResendInviteAction(deps),
      sendResetLink: new SendResetLinkAction(deps),
      searchUsers: new SearchUsersAction(deps),
      listMovements: new ListMovementsAction(deps),
      createMovement: new CreateMovementAction(deps),
      renameMovement: new RenameMovementAction(deps),
      deleteMovement: new DeleteMovementAction(deps),
      listMasses: new ListMassesAction(deps),
      listSuggestedMasses: new ListSuggestedMassesAction(deps),
      getMass: new GetMassAction(deps),
      createMass: new CreateMassAction(deps),
      updateMass: new UpdateMassAction(deps),
      deleteMass: new DeleteMassAction(deps),
      duplicateMass: new DuplicateMassAction(deps),
      shareMass: new ShareMassAction(deps),
      leaveMass: new LeaveMassAction(deps),
      createShareLink: new CreateShareLinkAction(deps),
      revokeShareLink: new RevokeShareLinkAction(deps),
      joinMass: new JoinMassAction(deps),
      listSongs: new ListSongsAction(deps),
      getSong: new GetSongAction(deps),
      createSong: new CreateSongAction(deps),
      updateSong: new UpdateSongAction(deps),
      deleteSong: new DeleteSongAction(deps),
      uploadSongFile: new UploadSongFileAction(deps),
      removeSongFile: new RemoveSongFileAction(deps),
      createSongUpload: new CreateSongUploadAction(deps),
      attachSongUpload: new AttachSongUploadAction(deps),
      listGospels: new ListGospelsAction(deps),
      getGospel: new GetGospelAction(deps),
      createGospel: new CreateGospelAction(deps),
      updateGospel: new UpdateGospelAction(deps),
      deleteGospel: new DeleteGospelAction(deps),
      uploadGospelPdf: new UploadGospelPdfAction(deps),
      createGospelUpload: new CreateGospelUploadAction(deps),
      attachGospelUpload: new AttachGospelUploadAction(deps),
      listFlags: new ListFlagsAction(deps),
      createFlag: new CreateFlagAction(deps),
      updateFlag: new UpdateFlagAction(deps),
      deleteFlag: new DeleteFlagAction(deps),
      publishSite: new PublishSiteAction(deps),
      siteStatus: new GetSiteStatusAction(deps),
      importPsalms: new ImportPsalmsAction(deps),
      listImports: new ListImportsAction(deps),
      resolveImport: new ResolveImportAction(deps),
      cleanup: new CleanupAction(deps),
      recordAudit: new RecordAuditAction(deps),
      auditTargetLabel: new AuditTargetLabelAction(deps),
      listAudit: new ListAuditAction(deps),
    },
  };
}

export type Container = ReturnType<typeof buildContainer>;

export const UPLOADS_DIR = path.resolve("uploads");

/** Adaptadores reais: Postgres (local ou Neon), argon2, jose e Blob/disco. */
export function createAdapters(env: Env): Adapters & { pool: Pool } {
  const pool = createPool(env.DATABASE_URL);
  return {
    pool,
    users: new PgUserRepository(pool),
    sessions: new PgSessionRepository(pool),
    authTokens: new PgAuthTokenRepository(pool),
    trustedDevices: new PgTrustedDeviceRepository(pool),
    email:
      env.emailEnabled && env.RESEND_API_KEY
        ? new ResendEmailSender(env.RESEND_API_KEY, env.EMAIL_FROM)
        : new ConsoleEmailSender({ showContent: env.NODE_ENV !== "production" }),
    movements: new PgMovementRepository(pool),
    masses: new PgMassRepository(pool),
    songs: new PgSongRepository(pool),
    gospels: new PgGospelRepository(pool),
    flags: new PgFlagRepository(pool),
    site: new DeployHookPublisher(env.SITE_DEPLOY_HOOK_URL),
    psalmSource: new DioceseMontenegroSource(env.PSALM_SOURCE_URL),
    pdf: new UnpdfReader(),
    imports: new PgImportRepository(pool),
    maintenance: new PgMaintenanceRepository(pool),
    siteState: new PgSiteStateRepository(pool),
    audit: new PgAuditRepository(pool),
    rateLimits: new PgRateLimitCounter(pool),
    captcha: env.CAPTCHA_SECRET ? new CaptchaVerifier(env.CAPTCHA_SECRET, env.CAPTCHA_PROVIDER) : new DisabledHumanVerifier(),
    hasher: new Argon2PasswordHasher(),
    tokens: new JoseTokenService(env.JWT_SECRET, env.ACCESS_TOKEN_TTL_SECONDS),
    storage: env.BLOB_READ_WRITE_TOKEN
      ? new VercelBlobStorage(env.BLOB_READ_WRITE_TOKEN)
      : new LocalDiskStorage(UPLOADS_DIR, env.PUBLIC_URL),
    clock: { now: () => new Date() },
  };
}

export type Locale = 'id' | 'en';

export const MONTHS: Record<Locale, string[]> = {
  id: [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember',
  ],
  en: [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ],
};

export interface DashboardDictionary {
  brandName: string;
  searchPlaceholder: string;
  searchEmpty: string;
  navHome: string;
  navServices: string;
  navPersonal: string;
  navSecurity: string;
  navDevices: string;
  navPrivacy: string;
  navApps: string;
  navData: string;
  appsLauncherLabel: string;
  themeLight: string;
  themeDark: string;
  signOut: string;
  signInWithVz: string;
  signInGateTitle: string;
  signInGateSubtitle: string;
  signInGateHint: string;
  welcomeGreeting: (name: string) => string;
  homeSubtitle: string;
  footerHelp: string;
  footerPrivacy: string;
  footerTerms: string;
  close: string;
  save: string;
  cancel: string;
  edit: string;
  setup: string;
  remove: string;
  enabled: string;
  disabled: string;
  notSet: string;
  copied: string;
  copy: string;
  // Personal Info
  personalTitle: string;
  personalSubtitle: string;
  photoTitle: string;
  photoSubtitle: string;
  uploadPhoto: string;
  removePhoto: string;
  basicInfoTitle: string;
  basicInfoSubtitle: string;
  fullNameLabel: string;
  displayNameLabel: string;
  firstNameLabel: string;
  middleNameLabel: string;
  lastNameLabel: string;
  birthPlaceLabel: string;
  birthDateLabel: string;
  genderLabel: string;
  genderFemale: string;
  genderMale: string;
  genderPreferNot: string;
  genderCustom: string;
  customGenderLabel: string;
  accountTypeLabel: string;
  accountTypePersonal: string;
  accountTypeOrg: string;
  accountTypeBusiness: string;
  coreIdentityTitle: string;
  coreIdentitySubtitle: string;
  permanentIdLabel: string;
  permanentIdNote: string;
  usernameLabel: string;
  vzMailLabel: string;
  primaryEmailLabel: string;
  claimUsernameBtn: string;
  claimUsernameTitle: string;
  claimUsernameDesc: string;
  billingTitle: string;
  billingSubtitle: string;
  companyLabel: string;
  address1Label: string;
  address2Label: string;
  cityLabel: string;
  stateLabel: string;
  postalCodeLabel: string;
  countryLabel: string;
  billingPhoneLabel: string;
  taxIdLabel: string;
  currencyLabel: string;
  paperlessReceiptLabel: string;
  autoRenewLabel: string;
  // Services Hub
  servicesTitle: string;
  servicesSubtitle: string;
  servicesSearchPlaceholder: string;
  servicesOpenBtn: string;
  servicesDetailsBtn: string;
  servicesRefreshBtn: string;
  servicesNoResults: string;
  // Security
  securityTitle: string;
  securitySubtitle: string;
  signInOptionsTitle: string;
  passwordSignInLabel: string;
  passwordSignInDesc: string;
  changePasswordBtn: string;
  currentPasswordLabel: string;
  newPasswordLabel: string;
  confirmPasswordLabel: string;
  twoFactorTitle: string;
  twoFactorSubtitle: string;
  methodTotp: string;
  methodRecoveryEmail: string;
  methodRecoveryPhrase: string;
  methodPasskey: string;
  methodPhone: string;
  linkedAccountsTitle: string;
  linkedAccountsSubtitle: string;
  linkAccount: string;
  unlinkAccount: string;
  recentActivityTitle: string;
  recentActivitySubtitle: string;
  // Devices
  devicesTitle: string;
  devicesSubtitle: string;
  currentDeviceLabel: string;
  signOutDevice: string;
  signOutAllOther: string;
  devicesEmpty: string;
  // Privacy & Public Profile
  privacyTitle: string;
  privacySubtitle: string;
  publicSlugTitle: string;
  publicSlugSubtitle: string;
  openPublicProfile: string;
  retiredSlugsTitle: string;
  visibilityTitle: string;
  visPublic: string;
  visUnlisted: string;
  visPrivate: string;
  searchIndexingLabel: string;
  searchIndexingDesc: string;
  verifiedDirectoryLabel: string;
  verifiedDirectoryDesc: string;
  bioSectionTitle: string;
  headlineLabel: string;
  bioLabel: string;
  locationLabel: string;
  websiteLabel: string;
  fieldVisibilityTitle: string;
  // Connected Apps
  appsTitle: string;
  appsSubtitle: string;
  ecosystemAppsTitle: string;
  thirdPartyAppsTitle: string;
  revokeAccess: string;
  noThirdPartyApps: string;
  // Data & Account
  dataTitle: string;
  dataSubtitle: string;
  exportTitle: string;
  exportDesc: string;
  exportBtn: string;
  preferencesTitle: string;
  languageLabel: string;
  appearanceLabel: string;
  dangerZoneTitle: string;
  deactivateTitle: string;
  deactivateDesc: string;
  deactivateBtn: string;
  cancelDeactivationBtn: string;
}

export const DICTIONARY: Record<Locale, DashboardDictionary> = {
  id: {
    brandName: 'Akun VZ',
    searchPlaceholder: 'Cari di Akun VZ',
    searchEmpty: 'Tidak ada pengaturan yang cocok.',
    navHome: 'Beranda',
    navServices: 'Layanan VZ',
    navPersonal: 'Info pribadi',
    navSecurity: 'Keamanan',
    navDevices: 'Perangkat Anda',
    navPrivacy: 'Privasi & profil',
    navApps: 'Aplikasi terhubung',
    navData: 'Data & pengaturan',
    appsLauncherLabel: 'Layanan VZ',
    themeLight: 'Mode terang',
    themeDark: 'Mode gelap',
    signOut: 'Keluar',
    signInWithVz: 'Masuk dengan Akun VZ',
    signInGateTitle: 'Kelola Akun VZ Anda',
    signInGateSubtitle:
      'Masuk menggunakan Akun VZ Anda untuk mengatur info pribadi, keamanan, perangkat aktif, dan privasi profil publik.',
    signInGateHint: 'Autentikasi Anda dikelola secara terpusat di accounts.vz.gay.',
    welcomeGreeting: (name) => `Selamat datang, ${name}`,
    homeSubtitle:
      'Kelola info, privasi, dan keamanan untuk menjadikan layanan VZ bekerja lebih baik bagi Anda.',
    footerHelp: 'Bantuan',
    footerPrivacy: 'Privasi',
    footerTerms: 'Persyaratan',
    close: 'Tutup',
    save: 'Simpan',
    cancel: 'Batal',
    edit: 'Ubah',
    setup: 'Atur',
    remove: 'Hapus',
    enabled: 'Aktif',
    disabled: 'Nonaktif',
    notSet: 'Belum diatur',
    copied: 'Disalin',
    copy: 'Salin',
    personalTitle: 'Info pribadi',
    personalSubtitle: 'Info tentang Anda dan preferensi profil di seluruh layanan VZ.',
    photoTitle: 'Foto profil',
    photoSubtitle: 'Foto membantu mempersonalisasi akun Anda di layanan dan profil publik VZ.',
    uploadPhoto: 'Unggah foto baru',
    removePhoto: 'Hapus foto',
    basicInfoTitle: 'Info dasar',
    basicInfoSubtitle: 'Beberapa info mungkin terlihat oleh orang lain yang menggunakan layanan VZ.',
    fullNameLabel: 'Nama lengkap',
    displayNameLabel: 'Nama tampilan',
    firstNameLabel: 'Nama depan',
    middleNameLabel: 'Nama tengah (opsional)',
    lastNameLabel: 'Nama belakang (opsional)',
    birthPlaceLabel: 'Tempat lahir',
    birthDateLabel: 'Tanggal lahir',
    genderLabel: 'Gender',
    genderFemale: 'Wanita',
    genderMale: 'Pria',
    genderPreferNot: 'Tidak ingin memberi tahu',
    genderCustom: 'Kustom',
    customGenderLabel: 'Sebutkan gender Anda',
    accountTypeLabel: 'Jenis akun',
    accountTypePersonal: 'Pribadi',
    accountTypeOrg: 'Organisasi / Komunitas',
    accountTypeBusiness: 'Bisnis',
    coreIdentityTitle: 'Identitas inti Akun VZ',
    coreIdentitySubtitle:
      'ID permanen tidak pernah berubah meskipun nama tampilan atau slug profil publik Anda diperbarui.',
    permanentIdLabel: 'ID permanen akun',
    permanentIdNote: 'Identitas tetap Anda di seluruh layanan VZ. Tidak dapat diubah.',
    usernameLabel: 'Nama pengguna',
    vzMailLabel: 'Alamat VZ Mail',
    primaryEmailLabel: 'Email utama',
    claimUsernameBtn: 'Klaim nama pengguna (1×)',
    claimUsernameTitle: 'Klaim nama pengguna permanen Anda',
    claimUsernameDesc:
      'Anda dapat memilih nama pengguna pilihan Anda satu kali. Nama pengguna sebelumnya akan dikunci secara permanen agar tidak dapat digunakan orang lain.',
    billingTitle: 'Profil penagihan & pembayaran (VZ Pay)',
    billingSubtitle:
      'Data kontak dan alamat penagihan terpadu yang digunakan untuk VZ Pay (pay.vz.gay), faktur, dan langganan ekosistem VZ.',
    companyLabel: 'Nama perusahaan / organisasi (opsional)',
    address1Label: 'Alamat baris 1',
    address2Label: 'Alamat baris 2 (opsional)',
    cityLabel: 'Kota / Kabupaten',
    stateLabel: 'Provinsi / Wilayah',
    postalCodeLabel: 'Kode pos',
    countryLabel: 'Negara',
    billingPhoneLabel: 'Nomor telepon kontak',
    taxIdLabel: 'NPWP / ID Pajak (opsional)',
    currencyLabel: 'Mata uang penagihan',
    paperlessReceiptLabel: 'Kirim struk & faktur digital VZ Pay secara otomatis ke email saya',
    autoRenewLabel: 'Perpanjangan otomatis untuk langganan layanan VZ aktif',
    servicesTitle: 'Semua layanan ekosistem VZ',
    servicesSubtitle:
      'Akses seluruh layanan VZ dan pantau ringkasan aktivitas akun Anda secara terpadu dari satu dasbor.',
    servicesSearchPlaceholder: 'Cari layanan VZ (contoh: Mail, Desk, Library, Games, Menfess...)',
    servicesOpenBtn: 'Buka layanan',
    servicesDetailsBtn: 'Ringkasan akun',
    servicesRefreshBtn: 'Segarkan ringkasan',
    servicesNoResults: 'Tidak ada layanan VZ yang cocok dengan pencarian Anda.',
    securityTitle: 'Keamanan',
    securitySubtitle: 'Pengaturan dan rekomendasi untuk membantu menjaga keamanan Akun VZ Anda.',
    signInOptionsTitle: 'Cara Anda masuk ke Akun VZ',
    passwordSignInLabel: 'Login dengan kata sandi',
    passwordSignInDesc:
      'Nonaktifkan jika Anda ingin masuk sepenuhnya tanpa sandi melalui kode email atau kunci sandi.',
    changePasswordBtn: 'Ubah kata sandi',
    currentPasswordLabel: 'Kata sandi saat ini',
    newPasswordLabel: 'Kata sandi baru',
    confirmPasswordLabel: 'Konfirmasi kata sandi baru',
    twoFactorTitle: 'Verifikasi 2 Langkah',
    twoFactorSubtitle:
      'Berlaku otomatis saat Anda masuk menggunakan kata sandi. Masuk tanpa sandi langsung melewati langkah ini.',
    methodTotp: 'Aplikasi Authenticator',
    methodRecoveryEmail: 'Email pemulihan',
    methodRecoveryPhrase: '12 kata pemulihan',
    methodPasskey: 'Kunci sandi (Passkey)',
    methodPhone: 'Nomor telepon (Telegram, WhatsApp, SMS)',
    linkedAccountsTitle: 'Akun pihak ketiga tertaut',
    linkedAccountsSubtitle:
      'Hubungkan atau putuskan penyedia login lain agar Anda dapat masuk ke Akun VZ yang sama dengan lebih praktis.',
    linkAccount: 'Tautkan',
    unlinkAccount: 'Putuskan',
    recentActivityTitle: 'Aktivitas keamanan terbaru',
    recentActivitySubtitle: 'Catatan perubahan keamanan dan akses terbaru pada akun Anda.',
    devicesTitle: 'Perangkat Anda',
    devicesSubtitle: 'Perangkat tempat Anda saat ini masuk ke Akun VZ.',
    currentDeviceLabel: 'Sesi saat ini',
    signOutDevice: 'Keluar',
    signOutAllOther: 'Keluar dari semua perangkat lain',
    devicesEmpty: 'Hanya perangkat ini yang sedang masuk ke akun Anda.',
    privacyTitle: 'Privasi & profil publik',
    privacySubtitle:
      'Atur alamat halaman profil publik Anda di profile.vz.gay serta informasi apa saja yang boleh dilihat orang lain.',
    publicSlugTitle: 'Alamat profil publik (Slug)',
    publicSlugSubtitle:
      'Anda dapat mengganti tautan profil publik kapan saja tanpa mengubah alamat @imy.li. Slug lama akan dikunci permanen agar tidak direbut orang lain.',
    openPublicProfile: 'Buka profil publik',
    retiredSlugsTitle: 'Riwayat slug lama yang dilindungi',
    visibilityTitle: 'Visibilitas profil publik',
    visPublic: 'Publik — siapa saja dapat melihat profil Anda',
    visUnlisted: 'Hanya tautan — tidak ditampilkan di direktori publik',
    visPrivate: 'Privat — halaman profil disembunyikan sementara',
    searchIndexingLabel: 'Izinkan mesin pencari menampilkan profil saya',
    searchIndexingDesc: 'Matikan jika Anda tidak ingin profil publik muncul di hasil pencarian web.',
    verifiedDirectoryLabel: 'Tampilkan pada direktori profil publik terverifikasi',
    verifiedDirectoryDesc: 'Memungkinkan layanan ekosistem menampilkan kartu profil dasar Anda.',
    bioSectionTitle: 'Tampilan & bio publik',
    headlineLabel: 'Judul singkat / peran',
    bioLabel: 'Bio singkat',
    locationLabel: 'Lokasi (opsional)',
    websiteLabel: 'Situs web (opsional)',
    fieldVisibilityTitle: 'Informasi yang ditampilkan di profil publik',
    appsTitle: 'Aplikasi & layanan terhubung',
    appsSubtitle: 'Kelola layanan ekosistem VZ dan situs pihak ketiga yang memiliki akses ke akun Anda.',
    ecosystemAppsTitle: 'Layanan ekosistem VZ',
    thirdPartyAppsTitle: 'Situs & aplikasi pihak ketiga',
    revokeAccess: 'Cabut akses',
    noThirdPartyApps: 'Belum ada situs atau aplikasi pihak ketiga yang terhubung ke Akun VZ Anda.',
    dataTitle: 'Data & pengaturan akun',
    dataSubtitle: 'Unduh salinan data Anda, atur bahasa, tampilan, dan status akun.',
    exportTitle: 'Unduh data Akun VZ Anda',
    exportDesc:
      'Buat arsip ringkas berisi info profil, pengaturan privasi, data penagihan, dan riwayat aktivitas akun Anda dalam format JSON.',
    exportBtn: 'Unduh salinan data',
    preferencesTitle: 'Preferensi bahasa & tampilan',
    languageLabel: 'Bahasa tampilan',
    appearanceLabel: 'Tema tampilan',
    dangerZoneTitle: 'Kontrol status akun',
    deactivateTitle: 'Nonaktifkan atau hapus Akun VZ',
    deactivateDesc:
      'Pengajuan penonaktifan memberikan masa tenggang 30 hari sebelum data akun dan alamat @imy.li dinonaktifkan permanen.',
    deactivateBtn: 'Ajukan penonaktifan akun',
    cancelDeactivationBtn: 'Batalkan pengajuan penonaktifan',
  },
  en: {
    brandName: 'VZ Account',
    searchPlaceholder: 'Search VZ Account',
    searchEmpty: 'No matching settings found.',
    navHome: 'Home',
    navServices: 'VZ Services',
    navPersonal: 'Personal info',
    navSecurity: 'Security',
    navDevices: 'Your devices',
    navPrivacy: 'Privacy & profile',
    navApps: 'Connected apps',
    navData: 'Data & settings',
    appsLauncherLabel: 'VZ Services',
    themeLight: 'Light mode',
    themeDark: 'Dark mode',
    signOut: 'Sign out',
    signInWithVz: 'Sign in with VZ Account',
    signInGateTitle: 'Manage your VZ Account',
    signInGateSubtitle:
      'Sign in with your VZ Account to manage personal info, security, active devices, and public profile privacy.',
    signInGateHint: 'Authentication is handled centrally at accounts.vz.gay.',
    welcomeGreeting: (name) => `Welcome, ${name}`,
    homeSubtitle: 'Manage your info, privacy, and security to make VZ work better for you.',
    footerHelp: 'Help',
    footerPrivacy: 'Privacy',
    footerTerms: 'Terms',
    close: 'Close',
    save: 'Save',
    cancel: 'Cancel',
    edit: 'Edit',
    setup: 'Set up',
    remove: 'Remove',
    enabled: 'On',
    disabled: 'Off',
    notSet: 'Not set',
    copied: 'Copied',
    copy: 'Copy',
    personalTitle: 'Personal info',
    personalSubtitle: 'Info about you and your preferences across VZ services.',
    photoTitle: 'Profile picture',
    photoSubtitle: 'A profile picture helps personalize your account across VZ services and your public profile.',
    uploadPhoto: 'Upload new photo',
    removePhoto: 'Remove photo',
    basicInfoTitle: 'Basic info',
    basicInfoSubtitle: 'Some info may be visible to other people using VZ services.',
    fullNameLabel: 'Full name',
    displayNameLabel: 'Display name',
    firstNameLabel: 'First name',
    middleNameLabel: 'Middle name (optional)',
    lastNameLabel: 'Last name (optional)',
    birthPlaceLabel: 'Place of birth',
    birthDateLabel: 'Birthday',
    genderLabel: 'Gender',
    genderFemale: 'Female',
    genderMale: 'Male',
    genderPreferNot: 'Rather not say',
    genderCustom: 'Custom',
    customGenderLabel: 'Specify your gender',
    accountTypeLabel: 'Account type',
    accountTypePersonal: 'Personal',
    accountTypeOrg: 'Organization / Community',
    accountTypeBusiness: 'Business',
    coreIdentityTitle: 'Core VZ Account identity',
    coreIdentitySubtitle:
      'Your permanent ID never changes even when you update your display name or public profile slug.',
    permanentIdLabel: 'Permanent Account ID',
    permanentIdNote: 'Your permanent identifier across all VZ services. Cannot be changed.',
    usernameLabel: 'Username',
    vzMailLabel: 'VZ Mail address',
    primaryEmailLabel: 'Primary email',
    claimUsernameBtn: 'Claim username (1×)',
    claimUsernameTitle: 'Claim your permanent username',
    claimUsernameDesc:
      'You can choose your preferred username once. Your previous handle will be permanently retired so nobody else can reuse it.',
    billingTitle: 'Billing & payment profile (VZ Pay)',
    billingSubtitle:
      'Unified contact and billing address details used for VZ Pay (pay.vz.gay), invoices, and VZ ecosystem subscriptions.',
    companyLabel: 'Company / organization (optional)',
    address1Label: 'Address line 1',
    address2Label: 'Address line 2 (optional)',
    cityLabel: 'City',
    stateLabel: 'State / Province',
    postalCodeLabel: 'Postal code',
    countryLabel: 'Country',
    billingPhoneLabel: 'Contact phone',
    taxIdLabel: 'Tax ID (optional)',
    currencyLabel: 'Billing currency',
    paperlessReceiptLabel: 'Automatically send VZ Pay digital receipts & invoices to my email',
    autoRenewLabel: 'Auto-renew active VZ subscriptions',
    servicesTitle: 'All VZ ecosystem services',
    servicesSubtitle:
      'Access every VZ service and review your read-only personal activity summaries from one unified dashboard.',
    servicesSearchPlaceholder: 'Search VZ services (e.g. Mail, Desk, Library, Games, Menfess...)',
    servicesOpenBtn: 'Open service',
    servicesDetailsBtn: 'Account summary',
    servicesRefreshBtn: 'Refresh summary',
    servicesNoResults: 'No VZ services match your search.',
    securityTitle: 'Security',
    securitySubtitle: 'Settings and recommendations to help keep your VZ Account secure.',
    signInOptionsTitle: 'How you sign in to VZ',
    passwordSignInLabel: 'Password sign-in',
    passwordSignInDesc:
      'Turn off if you prefer signing in completely passwordless with email codes or passkeys.',
    changePasswordBtn: 'Change password',
    currentPasswordLabel: 'Current password',
    newPasswordLabel: 'New password',
    confirmPasswordLabel: 'Confirm new password',
    twoFactorTitle: '2-Step Verification',
    twoFactorSubtitle:
      'Applies automatically when signing in with a password. Passwordless sign-in skips this step.',
    methodTotp: 'Authenticator app',
    methodRecoveryEmail: 'Recovery email',
    methodRecoveryPhrase: '12-word recovery phrase',
    methodPasskey: 'Passkeys',
    methodPhone: 'Phone number (Telegram, WhatsApp, SMS)',
    linkedAccountsTitle: 'Linked third-party accounts',
    linkedAccountsSubtitle:
      'Connect or disconnect external sign-in providers so they open the same VZ Account.',
    linkAccount: 'Link',
    unlinkAccount: 'Unlink',
    recentActivityTitle: 'Recent security activity',
    recentActivitySubtitle: 'Recent sign-ins and security updates on your account.',
    devicesTitle: 'Your devices',
    devicesSubtitle: 'Devices where you are currently signed in to your VZ Account.',
    currentDeviceLabel: 'Current session',
    signOutDevice: 'Sign out',
    signOutAllOther: 'Sign out of all other devices',
    devicesEmpty: 'Only this device is currently signed in to your account.',
    privacyTitle: 'Privacy & public profile',
    privacySubtitle:
      'Manage your public profile URL at profile.vz.gay and choose what information is visible to others.',
    publicSlugTitle: 'Public profile address (Slug)',
    publicSlugSubtitle:
      'You can update your public profile slug anytime without affecting your @imy.li email. Retired slugs stay locked to prevent impersonation.',
    openPublicProfile: 'Open public profile',
    retiredSlugsTitle: 'Protected retired slugs',
    visibilityTitle: 'Public profile visibility',
    visPublic: 'Public — anyone can view your profile',
    visUnlisted: 'Link only — hidden from public directories',
    visPrivate: 'Private — profile page temporarily hidden',
    searchIndexingLabel: 'Allow search engines to index my profile',
    searchIndexingDesc: 'Turn off to keep your public profile out of web search results.',
    verifiedDirectoryLabel: 'Include in verified public profile directory',
    verifiedDirectoryDesc: 'Allows ecosystem services to display your basic profile card.',
    bioSectionTitle: 'Public profile details',
    headlineLabel: 'Short headline / role',
    bioLabel: 'Short bio',
    locationLabel: 'Location (optional)',
    websiteLabel: 'Website (optional)',
    fieldVisibilityTitle: 'Information shown on your public profile',
    appsTitle: 'Connected apps & services',
    appsSubtitle: 'Review VZ ecosystem services and third-party sites with access to your account.',
    ecosystemAppsTitle: 'VZ ecosystem services',
    thirdPartyAppsTitle: 'Third-party sites & apps',
    revokeAccess: 'Revoke access',
    noThirdPartyApps: 'No third-party websites or apps are currently connected to your VZ Account.',
    dataTitle: 'Data & account settings',
    dataSubtitle: 'Download a copy of your data, set language, appearance, and account status.',
    exportTitle: 'Download your VZ Account data',
    exportDesc:
      'Create a portable JSON archive containing your profile info, privacy preferences, billing profile, and recent activity.',
    exportBtn: 'Download data copy',
    preferencesTitle: 'Language & appearance',
    languageLabel: 'Display language',
    appearanceLabel: 'Theme',
    dangerZoneTitle: 'Account status controls',
    deactivateTitle: 'Deactivate or delete VZ Account',
    deactivateDesc:
      'Requesting deactivation starts a 30-day grace period before your account and @imy.li address are permanently closed.',
    deactivateBtn: 'Request deactivation',
    cancelDeactivationBtn: 'Cancel deactivation request',
  },
};

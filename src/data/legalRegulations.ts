// Global Government Regulatory Frameworks for BellBird Terms & Conditions and Privacy Policy
// Covers major jurisdictions worldwide plus regional/UN baseline protections.

export type LegalRegion =
  | 'Global'
  | 'Europe'
  | 'Americas'
  | 'Asia-Pacific'
  | 'Middle East & Africa';

export interface LegalClause {
  title: string;
  body: string;
  highlights?: string[];
}

export interface CountryRegulation {
  code: string;
  name: string;
  region: LegalRegion;
  coveredCountries: string[];
  governingLaws: string[];
  regulator: string;
  minAge: string;
  responseSla: string;
  breachWindow: string;
  grievanceContact: string;
  privacyClauses: LegalClause[];
  termsClauses: LegalClause[];
}

export const LEGAL_LAST_UPDATED = 'December 19, 2026';
export const LEGAL_EFFECTIVE_VERSION = '2026.12 Global Compliance Edition';

export const UNIVERSAL_PRIVACY_SECTIONS: LegalClause[] = [
  {
    title: '01. Information We Collect & Data Minimization',
    body: 'BellBird collects only the personal data strictly necessary to provide your account, publish posts according to your visibility rules, deliver direct messages, and enforce community safety.',
    highlights: [
      'Account credentials: display name, @username, email address, optional phone number, and cryptographically salted password hashes.',
      'User content & social graph: posts, replies, media attachments with alt text, bookmarks, lists, follows, blocks, and muted words.',
      'Security & device telemetry: active session tokens, device labels, and rate-limiting metadata to prevent abuse and unauthorized logins.',
      'Privacy-safe analytics: strictly aggregated, non-PII product events; we never transmit post contents, private messages, or emails to analytics.',
    ],
  },
  {
    title: '02. How We Use & Protect Your Personal Data',
    body: 'We process data to operate BellBird timelines, authenticate sessions, enforce blocking/muting and moderation queues, and fulfill legal obligations. We do not sell your personal data or private messages to third-party data brokers.',
    highlights: [
      'Transport & storage security: TLS encryption in transit, salted scrypt/bcrypt password hashing, and server-side authorization checks.',
      'Private account enforcement: private profiles, follower-only posts, and direct messages are excluded from search crawlers and unauthenticated APIs.',
      'Session control: inspect and revoke any active device session immediately under Settings → Sessions.',
    ],
  },
  {
    title: '03. Data Portability, Retention & Deletion',
    body: 'You maintain direct control over your account archive. You may export a structured JSON copy of your profile, posts, settings, and social graph or request account deactivation and permanent deletion at any time in Settings → Your data.',
    highlights: [
      'Deleted posts and revoked accounts are immediately removed from public feeds and search engine sitemaps.',
      'Security audit logs and statutory legal-hold records are retained only for the minimum duration mandated by applicable government law.',
    ],
  },
];

export const UNIVERSAL_TERMS_SECTIONS: LegalClause[] = [
  {
    title: '01. Acceptance of Terms & Account Responsibility',
    body: 'By creating a BellBird account or accessing BellBird on web, Android, or iOS, you agree to these Terms & Conditions and all mandatory government regulations applicable in your country of residence.',
    highlights: [
      'You are responsible for safeguarding your login credentials and notifying BellBird of unauthorized account access.',
      'You must meet the minimum digital consent age required in your country or have verified parental/guardian authorization where permitted by law.',
    ],
  },
  {
    title: '02. Content Ownership & License to BellBird',
    body: 'You retain full intellectual property ownership of the text, photographs, videos, and other original content you publish on BellBird. You grant BellBird a limited, non-exclusive, worldwide, royalty-free license solely to host, format, transmit, and display your content in accordance with your chosen visibility settings.',
    highlights: [
      'This license terminates automatically when you delete your content or account, subject to reasonable technical cache propagation and legal holds.',
      'You represent that you hold all necessary rights to media and links you publish and will respect copyright, trademark, and personality rights.',
    ],
  },
  {
    title: '03. Community Conduct, Safety & Enforcement',
    body: 'To maintain a safe global community, you must not publish unlawful material, hate speech, non-consensual intimate imagery, CSAM, terrorist or violent extremist content, targeted harassment, doxxing, impersonation, or automated spam.',
    highlights: [
      'BellBird may restrict visibility, remove violating posts, suspend accounts, or escalate severe violations to competent authorities as required by law.',
      'Every moderation decision is recorded in an internal audit log, and affected users may submit an appeal via Trust, Safety & Policies → Moderation Appeals.',
    ],
  },
  {
    title: '04. Service Availability, Warranties & Statutory Consumer Rights',
    body: 'BellBird is provided on an ongoing basis with continuous security and accessibility improvements. Nothing in these Terms excludes, restricts, or modifies non-waivable statutory consumer warranties or legal remedies granted by your local government.',
  },
];

export const COUNTRY_REGULATIONS: CountryRegulation[] = [
  {
    code: 'GLOBAL',
    name: 'Global Baseline (All Countries)',
    region: 'Global',
    coveredCountries: ['All UN Member States & Territories'],
    governingLaws: [
      'OECD Privacy Guidelines',
      'UN Guiding Principles on Business & Human Rights',
      'Universal BellBird Privacy & Safety Charter',
    ],
    regulator: 'Applicable National Data Protection & Communications Authority',
    minAge: '13+ (or higher national age of digital consent)',
    responseSla: '30 calendar days',
    breachWindow: '72 hours to competent authority where required',
    grievanceContact: 'privacy@bellbird.ai.studio · In-app Settings & Policies',
    privacyClauses: [
      {
        title: 'Cross-Border Baseline Protections',
        body: 'Regardless of where you access BellBird, we apply strict data minimization, explicit consent for optional features, JSON data portability, permanent account deletion, and server-enforced privacy controls.',
      },
      {
        title: 'Local Law Supremacy',
        body: 'Where your country enforces stronger data protection, breach notification, or localization rules than our global baseline, the stricter national statutory standard automatically governs your account.',
      },
    ],
    termsClauses: [
      {
        title: 'Jurisdictional Compliance',
        body: 'Select your specific country or region from the country menu to inspect the exact government statutes, age thresholds, content takedown timelines, and consumer protections applicable to you.',
      },
      {
        title: 'Fair Appeals & Transparency',
        body: 'Users worldwide receive clear notice of content enforcement actions and access to human moderation review through the Moderation Appeals workflow.',
      },
    ],
  },
  {
    code: 'IN',
    name: 'India',
    region: 'Asia-Pacific',
    coveredCountries: ['India (Republic of India)'],
    governingLaws: [
      'Digital Personal Data Protection Act, 2023 (DPDP Act)',
      'Information Technology Act, 2000 & IT (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021',
      'CERT-In Cyber Security Directions, 2022',
    ],
    regulator: 'Data Protection Board of India (DPBI) & MeitY / Grievance Appellate Committee (GAC)',
    minAge: '18+ (verifiable parental consent required under age 18 per DPDP Act Sec. 9)',
    responseSla: '24 hours acknowledgment · 15 days resolution (72 hours for urgent removal)',
    breachWindow: '6 hours to CERT-In; prompt notification to DPBI and affected Data Principals',
    grievanceContact: 'Grievance Officer (India): grievance-in@bellbird.ai.studio',
    privacyClauses: [
      {
        title: 'Data Principal Rights (DPDP Act, 2023)',
        body: 'As a Data Principal in India, you have the statutory right to obtain a summary of personal data processed, request correction, completion, updating, or erasure of your personal data, withdraw consent as easily as it was given, and nominate another individual to exercise your rights in the event of death or incapacity.',
      },
      {
        title: 'Verifiable Consent for Minors & Persons with Disabilities',
        body: 'In compliance with Section 9 of the DPDP Act 2023, BellBird prohibits behavioral tracking, targeted advertising, or detrimental processing of personal data belonging to users under 18 years of age and requires verifiable consent from a parent or lawful guardian.',
      },
      {
        title: 'Grievance Officer & Data Breach Reporting',
        body: 'BellBird maintains a designated India Grievance Officer for DPDP and IT Rules inquiries. Reportable cybersecurity incidents are escalated to CERT-In within 6 hours and personal data breaches are notified to the Data Protection Board of India and impacted users.',
      },
    ],
    termsClauses: [
      {
        title: 'IT Rules 2021 Due Diligence & Prohibited Content',
        body: 'In accordance with Rule 3(1)(b) of the IT (Intermediary Guidelines) Rules 2021, users must not host, display, upload, or share content that infringes intellectual property, deceives or misleads about message origin, impersonates another person, threatens the unity, integrity, defence, security, or sovereignty of India, or is obscene or harmful to children.',
      },
      {
        title: 'Statutory Takedown & Grievance Appellate Committee (GAC)',
        body: 'Complaints regarding non-consensual intimate imagery or impersonation are acted upon within 24 hours. General grievances are acknowledged within 24 hours and resolved within 15 days. Dissatisfied users may appeal to the Government of India Grievance Appellate Committee (GAC) within 30 days.',
      },
    ],
  },
  {
    code: 'EU',
    name: 'European Union & EEA (27+3 States)',
    region: 'Europe',
    coveredCountries: [
      'Austria', 'Belgium', 'Bulgaria', 'Croatia', 'Cyprus', 'Czechia', 'Denmark', 'Estonia',
      'Finland', 'France', 'Germany', 'Greece', 'Hungary', 'Ireland', 'Italy', 'Latvia',
      'Lithuania', 'Luxembourg', 'Malta', 'Netherlands', 'Poland', 'Portugal', 'Romania',
      'Slovakia', 'Slovenia', 'Spain', 'Sweden', 'Iceland', 'Liechtenstein', 'Norway',
    ],
    governingLaws: [
      'General Data Protection Regulation (EU GDPR 2016/679)',
      'Digital Services Act (DSA — Regulation EU 2022/2065)',
      'ePrivacy Directive (2002/58/EC)',
      'EU Consumer Rights Directive (2011/83/EU)',
    ],
    regulator: 'European Data Protection Board (EDPB), National DPAs & Digital Services Coordinators',
    minAge: '16+ (or 13–15 per national Member State derogation under GDPR Art. 8)',
    responseSla: '1 month (extendable by 2 months for complex requests under GDPR Art. 12)',
    breachWindow: '72 hours to lead Supervisory Authority (GDPR Art. 33)',
    grievanceContact: 'EU Data Protection Officer (DPO): dpo-eu@bellbird.ai.studio',
    privacyClauses: [
      {
        title: 'Lawful Bases & GDPR Data Subject Rights (Arts. 6 & 15–22)',
        body: 'We process EEA personal data strictly under Contract Performance (Art. 6(1)(b)), Consent (Art. 6(1)(a)), Legal Obligation (Art. 6(1)(c)), or Legitimate Interests (Art. 6(1)(f)). You have the right to access, rectify, erase ("right to be forgotten"), restrict processing, receive machine-readable data portability (Art. 20), object to profiling, and lodge a complaint with your local EU Supervisory Authority.',
      },
      {
        title: 'International Data Transfers (Chapter V GDPR)',
        body: 'Any transfer of personal data outside the EEA relies on European Commission Adequacy Decisions or Standard Contractual Clauses (SCCs) supplemented with encryption and strict access controls.',
      },
    ],
    termsClauses: [
      {
        title: 'Digital Services Act (DSA) Notice-and-Action & Statements of Reasons',
        body: 'Under EU Regulation 2022/2065, BellBird provides clear notice-and-action reporting for illegal content, issues specific Statements of Reasons whenever content or accounts are restricted, offers an internal complaint-handling mechanism, and respects out-of-court dispute settlement bodies certified by EU Digital Services Coordinators.',
      },
      {
        title: 'Chronological Recommender Option (DSA Art. 27)',
        body: 'In compliance with DSA transparency mandates, EEA users always have direct access to a non-profiled chronological Following feed alongside the For You timeline, with one-click recommendation resets.',
      },
    ],
  },
  {
    code: 'US',
    name: 'United States',
    region: 'Americas',
    coveredCountries: ['United States (Federal & All 50 States, DC, Puerto Rico)'],
    governingLaws: [
      'California Consumer Privacy Act / CPRA (CCPA/CPRA)',
      'Children’s Online Privacy Protection Act (COPPA)',
      'State Comprehensive Privacy Acts (VCDPA, CPA, CTDPA, UCPA, TDPSA, OCPA, FDBR)',
      'Digital Millennium Copyright Act (DMCA, 17 U.S.C. § 512) & 47 U.S.C. § 230',
    ],
    regulator: 'Federal Trade Commission (FTC), California Privacy Protection Agency (CPPA) & State Attorneys General',
    minAge: '13+ (COPPA prohibits collection from children under 13 without verifiable parental consent)',
    responseSla: '45 calendar days (extendable once by 45 days with notice)',
    breachWindow: 'Without unreasonable delay per applicable State Data Breach Notification Statutes',
    grievanceContact: 'US Privacy & DMCA Agent: legal-us@bellbird.ai.studio',
    privacyClauses: [
      {
        title: 'California (CCPA/CPRA) & Multi-State Consumer Privacy Rights',
        body: 'Residents of California, Virginia, Colorado, Connecticut, Texas, Utah, Oregon, Florida, and other enacting U.S. states have the right to know categories and specific pieces of personal information collected, request deletion or correction, opt out of sale/sharing or targeted advertising, limit use of sensitive personal information, and exercise rights free from discrimination.',
      },
      {
        title: 'No Sale of Personal Information & Global Privacy Control (GPC)',
        body: 'BellBird does not sell personal information for monetary or valuable consideration and honors browser-based Global Privacy Control (GPC) opt-out preference signals.',
      },
      {
        title: 'COPPA Protection for Children Under 13',
        body: 'BellBird is not directed to children under 13. If we learn personal information was collected from a child under 13 without verifiable parental consent, we promptly delete that account and associated records.',
      },
    ],
    termsClauses: [
      {
        title: 'DMCA Copyright Notice & Counter-Notification',
        body: 'BellBird complies with 17 U.S.C. § 512. Copyright owners may submit takedown notices to our designated DMCA Agent, and users whose content was removed due to mistake or misidentification may submit a statutory counter-notice.',
      },
      {
        title: 'U.S. Consumer Protection & Dispute Resolution',
        body: 'Nothing in these Terms waives non-waivable federal or state consumer rights, small-claims court eligibility, or statutory public injunctive relief where protected under applicable state law.',
      },
    ],
  },
  {
    code: 'GB',
    name: 'United Kingdom',
    region: 'Europe',
    coveredCountries: ['United Kingdom (England, Scotland, Wales, Northern Ireland)'],
    governingLaws: [
      'UK GDPR & Data Protection Act 2018',
      'Online Safety Act 2023',
      'Privacy and Electronic Communications Regulations (PECR)',
      'Consumer Rights Act 2015',
    ],
    regulator: 'Information Commissioner’s Office (ICO) & Ofcom',
    minAge: '13+ (Age Appropriate Design Code / Children’s Code protections apply to under-18s)',
    responseSla: '1 calendar month',
    breachWindow: '72 hours to ICO (UK GDPR Art. 33)',
    grievanceContact: 'UK Privacy Representative: privacy-uk@bellbird.ai.studio',
    privacyClauses: [
      {
        title: 'UK GDPR & Children’s Code Compliance',
        body: 'UK residents hold full UK GDPR rights (access, rectification, erasure, restriction, portability, and objection). Accounts of users under 18 default to high-privacy settings in line with the ICO Age Appropriate Design Code.',
      },
      {
        title: 'International Data Transfers (UK IDTA)',
        body: 'Cross-border transfers from the UK rely on UK adequacy regulations or the ICO International Data Transfer Agreement (IDTA) / UK Addendum.',
      },
    ],
    termsClauses: [
      {
        title: 'UK Online Safety Act 2023 Duties',
        body: 'BellBird enforces proactive safety controls, user empowerment tools (blocking, muting, keyword filters, reply boundaries), and rapid removal of priority illegal content in alignment with Ofcom Codes of Practice.',
      },
      {
        title: 'UK Statutory Consumer Rights',
        body: 'Your statutory rights under the Consumer Rights Act 2015 remain fully unaffected, and nothing in these Terms limits liability for death or personal injury caused by negligence or fraud.',
      },
    ],
  },
  {
    code: 'CA',
    name: 'Canada',
    region: 'Americas',
    coveredCountries: ['Canada (All Provinces & Territories including Québec)'],
    governingLaws: [
      'Personal Information Protection and Electronic Documents Act (PIPEDA)',
      'Québec Act Respecting the Protection of Personal Information in the Private Sector (Law 25)',
      'Canada’s Anti-Spam Legislation (CASL)',
    ],
    regulator: 'Office of the Privacy Commissioner of Canada (OPC) & Commission d’accès à l’information du Québec (CAI)',
    minAge: '14+ in Québec (parental consent required under 14 per Law 25); 13+ elsewhere',
    responseSla: '30 calendar days',
    breachWindow: 'As soon as feasible to OPC/CAI and affected individuals if real risk of significant harm',
    grievanceContact: 'Canada Privacy Officer: privacy-ca@bellbird.ai.studio',
    privacyClauses: [
      {
        title: 'Meaningful Consent & Québec Law 25 Rights',
        body: 'We collect and use personal information strictly with meaningful, plain-language consent. Québec residents enjoy enhanced Law 25 rights including computerized data portability, de-indexing/cessation of dissemination rights, and Privacy Impact Assessments prior to cross-border transfers.',
      },
      {
        title: 'CASL Electronic Communications',
        body: 'Non-transactional email or notification communications strictly adhere to CASL express consent and instant opt-out requirements.',
      },
    ],
    termsClauses: [
      {
        title: 'Provincial Consumer Protection (including Québec CPA)',
        body: 'For residents of Québec and other Canadian provinces with mandatory consumer statutes, local consumer protection laws and local court jurisdiction govern where required by statute.',
      },
    ],
  },
  {
    code: 'AU',
    name: 'Australia',
    region: 'Asia-Pacific',
    coveredCountries: ['Australia (Commonwealth, States & Territories)'],
    governingLaws: [
      'Privacy Act 1988 (Cth) & Australian Privacy Principles (APPs)',
      'Notifiable Data Breaches (NDB) Scheme',
      'Online Safety Act 2021 (Cth) & Social Media Minimum Age Amendment',
      'Australian Consumer Law (ACL)',
    ],
    regulator: 'Office of the Australian Information Commissioner (OAIC) & eSafety Commissioner',
    minAge: '16+ (aligned with Australian Online Safety Amendment social media age requirements)',
    responseSla: '30 calendar days',
    breachWindow: 'Prompt assessment (max 30 days) and notification to OAIC & affected users for eligible breaches',
    grievanceContact: 'Australia Privacy Officer: privacy-au@bellbird.ai.studio',
    privacyClauses: [
      {
        title: 'Australian Privacy Principles (APPs 1–13)',
        body: 'We handle personal information transparently under the 13 Australian Privacy Principles, allowing pseudonymity where practicable, providing access and correction rights under APPs 12–13, and taking reasonable steps before overseas disclosure (APP 8).',
      },
    ],
    termsClauses: [
      {
        title: 'Online Safety Act 2021 & eSafety Compliance',
        body: 'BellBird responds rapidly to eSafety Commissioner removal notices covering cyber-abuse, non-consensual sharing of intimate images, and Class 1/Class 2 harmful material.',
      },
      {
        title: 'Australian Consumer Law Non-Excludable Guarantees',
        body: 'Nothing in these Terms excludes, restricts, or modifies statutory consumer guarantees under Schedule 2 of the Competition and Consumer Act 2010 (Cth).',
      },
    ],
  },
  {
    code: 'BR',
    name: 'Brazil',
    region: 'Americas',
    coveredCountries: ['Brazil (Federative Republic of Brazil)'],
    governingLaws: [
      'Lei Geral de Proteção de Dados Pessoais (LGPD — Law No. 13.709/2018)',
      'Marco Civil da Internet (Law No. 12.965/2014)',
      'Código de Defesa do Consumidor (CDC — Law No. 8.078/1990)',
    ],
    regulator: 'Autoridade Nacional de Proteção de Dados (ANPD)',
    minAge: '13+ (specific parental consent required for children under 12 per LGPD Art. 14)',
    responseSla: '15 calendar days (LGPD Art. 19)',
    breachWindow: '3 business days to ANPD and affected data subjects (ANPD Resolution CD/ANPD No. 15)',
    grievanceContact: 'Encarregado de Dados (DPO Brazil): dpo-br@bellbird.ai.studio',
    privacyClauses: [
      {
        title: 'LGPD Article 18 Data Subject Rights',
        body: 'Brazilian residents have the right to confirm the existence of processing, access data, correct incomplete or inaccurate records, anonymize/block/delete excessive data, obtain data portability, revoke consent, and petition the ANPD.',
      },
      {
        title: 'Marco Civil Access Logs',
        body: 'Application access logs are safeguarded strictly in compliance with Article 15 of the Marco Civil da Internet and disclosed only pursuant to a valid Brazilian judicial order.',
      },
    ],
    termsClauses: [
      {
        title: 'Consumer Protection Code (CDC) & Portuguese Clarity',
        body: 'Mandatory protections under the Brazilian Consumer Protection Code (CDC) apply in full, including transparent disclosure of service rules and non-abusive contractual clauses.',
      },
    ],
  },
  {
    code: 'JP',
    name: 'Japan',
    region: 'Asia-Pacific',
    coveredCountries: ['Japan'],
    governingLaws: [
      'Act on the Protection of Personal Information (APPI)',
      'Information Distribution Platform Act (Amended Provider Liability Limitation Act)',
      'Consumer Contract Act (Japan)',
    ],
    regulator: 'Personal Information Protection Commission (PPC Japan)',
    minAge: '13+ (parental consent required for minors under 18 for binding legal acts per Civil Code)',
    responseSla: 'Without delay (typically within 14–30 days)',
    breachWindow: 'Prompt initial report (within 3–5 days) and formal report within 30 days to PPC',
    grievanceContact: 'Japan Privacy Desk: privacy-jp@bellbird.ai.studio',
    privacyClauses: [
      {
        title: 'APPI Purpose Specification & Disclosure Rights',
        body: 'We clearly specify utilization purposes, restrict third-party provision without prior consent, publish cross-border transfer safeguards (APPI Art. 28), and honor requests for disclosure, correction, suspension of use, or deletion of retained personal data.',
      },
    ],
    termsClauses: [
      {
        title: 'Defamation & Rights Infringement Takedowns',
        body: 'BellBird processes infringement removal notices transparently in accordance with Japan’s Information Distribution Platform Act and notifies users promptly of takedown decisions and appeal options.',
      },
    ],
  },
  {
    code: 'KR',
    name: 'South Korea',
    region: 'Asia-Pacific',
    coveredCountries: ['Republic of Korea (South Korea)'],
    governingLaws: [
      'Personal Information Protection Act (PIPA — Amended 2023/2024)',
      'Act on Promotion of Information and Communications Network Utilization and Information Protection',
      'Telecommunications Business Act',
    ],
    regulator: 'Personal Information Protection Commission (PIPC) & KCC',
    minAge: '14+ (verified legal guardian consent required under age 14 per PIPA Art. 22-2)',
    responseSla: '10 calendar days for access/correction/erasure requests',
    breachWindow: '72 hours to PIPC/KISA and affected data subjects',
    grievanceContact: 'Korea Domestic Privacy Agent: privacy-kr@bellbird.ai.studio',
    privacyClauses: [
      {
        title: 'PIPA Rights & Automated Decision Refusal (Art. 37-2)',
        body: 'Data subjects in South Korea may request access, correction, erasure, suspension of processing, data transmission, and may refuse or request explanation of fully automated decisions that significantly affect their rights.',
      },
      {
        title: 'Cross-Border Transfer Disclosure',
        body: 'We clearly disclose recipient countries, transfer purposes, retention periods, and the method to refuse overseas transfers under PIPA Article 28-8.',
      },
    ],
    termsClauses: [
      {
        title: 'Digital Sex Crime & Illegal Content Prevention',
        body: 'In strict compliance with South Korea’s Telecommunications Business Act, BellBird maintains zero tolerance and immediate removal workflows for illegal filmed material and non-consensual sexual content.',
      },
    ],
  },
  {
    code: 'SG',
    name: 'Singapore',
    region: 'Asia-Pacific',
    coveredCountries: ['Republic of Singapore'],
    governingLaws: [
      'Personal Data Protection Act 2012 (PDPA)',
      'Online Safety (Miscellaneous Amendments) Act & Code of Practice for Online Safety',
      'Protection from Online Falsehoods and Manipulation Act (POFMA)',
    ],
    regulator: 'Personal Data Protection Commission (PDPC) & IMDA',
    minAge: '13+ (enhanced safety protections for users under 18 under IMDA Online Safety Code)',
    responseSla: '30 calendar days',
    breachWindow: '3 calendar days to PDPC once a notifiable breach is assessed',
    grievanceContact: 'Singapore Data Protection Officer (DPO): dpo-sg@bellbird.ai.studio',
    privacyClauses: [
      {
        title: 'PDPA Consent, Purpose Limitation & Transfer Limitation',
        body: 'We collect, use, and disclose personal data with informed consent, allow withdrawal of consent at any time, ensure comparable standards of protection for overseas transfers, and appoint a dedicated Data Protection Officer.',
      },
    ],
    termsClauses: [
      {
        title: 'IMDA Online Safety Protections',
        body: 'Users in Singapore have clear reporting tools, account-level blocking and muting, and strict safeguards against egregious harmful content including suicide/self-harm, cyberbullying, and terrorism.',
      },
    ],
  },
  {
    code: 'CN',
    name: 'China (PRC)',
    region: 'Asia-Pacific',
    coveredCountries: ['People’s Republic of China (Mainland)'],
    governingLaws: [
      'Personal Information Protection Law (PIPL)',
      'Data Security Law (DSL)',
      'Cybersecurity Law (CSL)',
    ],
    regulator: 'Cyberspace Administration of China (CAC)',
    minAge: '14+ (explicit guardian consent required for minors under 14 per PIPL Art. 31)',
    responseSla: '15 working days',
    breachWindow: 'Immediate remedial measures and notification to CAC and affected individuals (PIPL Art. 57)',
    grievanceContact: 'PRC Personal Information Protection Contact: privacy-cn@bellbird.ai.studio',
    privacyClauses: [
      {
        title: 'PIPL Separate Consent & Individual Rights',
        body: 'Where PIPL applies, BellBird obtains separate consent for sensitive personal information and cross-border data transfers, honors rights to know, decide, access, copy, correct, supplement, and delete personal information, and provides clear opt-outs from automated algorithmic personalization.',
      },
    ],
    termsClauses: [
      {
        title: 'Algorithmic Transparency & Network Safety',
        body: 'Users may switch off personalized ranking at any time via the chronological Following feed and report unlawful or harmful content through in-app moderation tools.',
      },
    ],
  },
  {
    code: 'CH',
    name: 'Switzerland',
    region: 'Europe',
    coveredCountries: ['Swiss Confederation (Switzerland)'],
    governingLaws: [
      'Revised Federal Act on Data Protection (revFADP, effective Sept 2023)',
      'Swiss Code of Obligations',
    ],
    regulator: 'Federal Data Protection and Information Commissioner (FDPIC)',
    minAge: '13+ (capacity of judgement & parental involvement per Swiss Civil Code)',
    responseSla: '30 calendar days',
    breachWindow: 'As soon as possible to FDPIC for high-risk data security breaches',
    grievanceContact: 'Swiss Privacy Contact: privacy-ch@bellbird.ai.studio',
    privacyClauses: [
      {
        title: 'revFADP Privacy by Design & Portability',
        body: 'BellBird applies Privacy by Design and Privacy by Default, discloses cross-border destination safeguards under Art. 16 revFADP, and supports free access, correction, deletion, and structured JSON data portability (Art. 28 revFADP).',
      },
    ],
    termsClauses: [
      {
        title: 'Swiss Mandatory Law Protections',
        body: 'Mandatory provisions of Swiss contract and consumer law apply to Swiss residents without restriction.',
      },
    ],
  },
  {
    code: 'AE',
    name: 'United Arab Emirates',
    region: 'Middle East & Africa',
    coveredCountries: ['United Arab Emirates (Federal, DIFC & ADGM)'],
    governingLaws: [
      'UAE Federal Decree-Law No. 45 of 2021 on Protection of Personal Data (UAE PDPL)',
      'Federal Decree-Law No. 34 of 2021 on Combatting Rumors and Cybercrimes',
      'DIFC Data Protection Law No. 5 of 2020 / ADGM Data Protection Regulations 2021',
    ],
    regulator: 'UAE Data Office (and DIFC / ADGM Commissioners where applicable)',
    minAge: '18+ (guardian consent required for minors under applicable UAE civil law)',
    responseSla: '30 calendar days',
    breachWindow: 'Promptly to UAE Data Office and affected individuals where privacy/security is prejudiced',
    grievanceContact: 'MENA Privacy Desk: privacy-mena@bellbird.ai.studio',
    privacyClauses: [
      {
        title: 'UAE PDPL Data Subject Rights',
        body: 'UAE residents have the right to obtain information about processing, request transfer of personal data, request correction or erasure, restrict or stop processing, and object to solely automated processing with legal or significant effects.',
      },
    ],
    termsClauses: [
      {
        title: 'Respect for UAE Cybercrime & Online Conduct Laws',
        body: 'Users in the UAE must refrain from defamation, invasion of personal privacy, unauthorized recording, hate speech, or dissemination of prohibited digital content under Federal Decree-Law No. 34 of 2021.',
      },
    ],
  },
  {
    code: 'SA',
    name: 'Saudi Arabia',
    region: 'Middle East & Africa',
    coveredCountries: ['Kingdom of Saudi Arabia'],
    governingLaws: [
      'Saudi Personal Data Protection Law (PDPL — Royal Decree M/19 & M/148)',
      'Anti-Cyber Crime Law (Saudi Arabia)',
    ],
    regulator: 'Saudi Data & Artificial Intelligence Authority (SDAIA)',
    minAge: '18+ (legal guardian consent required for minors)',
    responseSla: '30 calendar days',
    breachWindow: '72 hours to SDAIA for reportable personal data breaches',
    grievanceContact: 'Saudi Privacy Contact: privacy-sa@bellbird.ai.studio',
    privacyClauses: [
      {
        title: 'Saudi PDPL Rights & Cross-Border Safeguards',
        body: 'Data subjects in Saudi Arabia enjoy the right to be informed, right to access and receive personal data in readable format, right to request correction/updating, right to request destruction of unnecessary data, and statutory protections on overseas transfers under SDAIA regulations.',
      },
    ],
    termsClauses: [
      {
        title: 'Saudi Online Conduct & Legal Compliance',
        body: 'Users agree to comply with the Kingdom’s Anti-Cyber Crime Law, including prohibitions against impersonation, defamation, extortion, and unlawful privacy intrusion.',
      },
    ],
  },
  {
    code: 'ZA',
    name: 'South Africa',
    region: 'Middle East & Africa',
    coveredCountries: ['Republic of South Africa'],
    governingLaws: [
      'Protection of Personal Information Act, 2013 (POPIA)',
      'Electronic Communications and Transactions Act (ECTA)',
      'Consumer Protection Act, 2008 (CPA)',
    ],
    regulator: 'Information Regulator (South Africa)',
    minAge: '18+ (competent person/guardian consent required for children under 18 per POPIA Sec. 35)',
    responseSla: '30 calendar days',
    breachWindow: 'As soon as reasonably possible to the Information Regulator and affected data subjects (Sec. 22)',
    grievanceContact: 'Information Officer (South Africa): privacy-za@bellbird.ai.studio',
    privacyClauses: [
      {
        title: 'POPIA Eight Conditions for Lawful Processing',
        body: 'BellBird upholds POPIA accountability, processing limitation, purpose specification, openness, security safeguards, and data subject participation, allowing you to request access, correction, or deletion of personal information and object to direct marketing.',
      },
    ],
    termsClauses: [
      {
        title: 'South African Consumer Protection Act',
        body: 'Nothing in these Terms limits mandatory rights granted to consumers under South Africa’s Consumer Protection Act 68 of 2008.',
      },
    ],
  },
  {
    code: 'NG',
    name: 'Nigeria',
    region: 'Middle East & Africa',
    coveredCountries: ['Federal Republic of Nigeria'],
    governingLaws: [
      'Nigeria Data Protection Act, 2023 (NDPA)',
      'Cybercrimes (Prohibition, Prevention, etc.) Act',
    ],
    regulator: 'Nigeria Data Protection Commission (NDPC)',
    minAge: '18+ (verifiable parental/guardian consent required for children under NDPA Sec. 31)',
    responseSla: '30 calendar days',
    breachWindow: '72 hours to NDPC for high-risk breaches',
    grievanceContact: 'Nigeria Data Protection Officer: privacy-ng@bellbird.ai.studio',
    privacyClauses: [
      {
        title: 'NDPA 2023 Data Subject Rights',
        body: 'Nigerian data subjects have the right to confirmation of processing, access, rectification, erasure, restriction, data portability, withdrawal of consent, and complaint submission to the Nigeria Data Protection Commission.',
      },
    ],
    termsClauses: [
      {
        title: 'Fair Enforcement & Cyber Safety',
        body: 'Users must refrain from cyberstalking, fraud, impersonation, and unlawful content in accordance with Nigerian law and BellBird Community Guidelines.',
      },
    ],
  },
  {
    code: 'KE',
    name: 'Kenya',
    region: 'Middle East & Africa',
    coveredCountries: ['Republic of Kenya'],
    governingLaws: [
      'Kenya Data Protection Act, 2019 (DPA)',
      'Computer Misuse and Cybercrimes Act, 2018',
    ],
    regulator: 'Office of the Data Protection Commissioner (ODPC Kenya)',
    minAge: '18+ (parental/guardian consent required for children under DPA Sec. 33)',
    responseSla: '14–30 calendar days per DPA Regulations',
    breachWindow: '72 hours to ODPC Kenya',
    grievanceContact: 'Kenya Privacy Contact: privacy-ke@bellbird.ai.studio',
    privacyClauses: [
      {
        title: 'Kenya DPA 2019 Rights',
        body: 'You have the statutory right to be informed of the use of your personal data, access your data, object to processing, correct false or misleading data, and request deletion of your personal data.',
      },
    ],
    termsClauses: [
      {
        title: 'Kenya Online Conduct & Redress',
        body: 'Users must respect privacy, intellectual property, and anti-harassment provisions under Kenyan law, with transparent appeals for moderation actions.',
      },
    ],
  },
  {
    code: 'MX',
    name: 'Mexico',
    region: 'Americas',
    coveredCountries: ['United Mexican States (Mexico)'],
    governingLaws: [
      'Federal Law on Protection of Personal Data Held by Private Parties (LFPDPPP)',
      'Federal Consumer Protection Law (PROFECO)',
    ],
    regulator: 'National Transparency & Data Protection Authority (Mexico)',
    minAge: '13+ (parental/guardian authorization for minors under Mexican Civil Code)',
    responseSla: '20 business days to respond + 15 business days to execute ARCO requests',
    breachWindow: 'Immediate notification to affected individuals for material security breaches',
    grievanceContact: 'Mexico ARCO Privacy Office: privacy-mx@bellbird.ai.studio',
    privacyClauses: [
      {
        title: 'ARCO Rights (Acceso, Rectificación, Cancelación y Oposición)',
        body: 'Residents of Mexico may exercise full ARCO rights—Access, Rectification, Cancellation, and Opposition—as well as revoke consent and limit data use or disclosure at any time.',
      },
    ],
    termsClauses: [
      {
        title: 'Mexican Consumer Protections',
        body: 'Mandatory consumer rights under Mexico’s Federal Consumer Protection Law remain fully preserved.',
      },
    ],
  },
  {
    code: 'AR',
    name: 'Argentina',
    region: 'Americas',
    coveredCountries: ['Argentine Republic (Argentina)'],
    governingLaws: [
      'Personal Data Protection Law No. 25.326 (PDPA)',
      'Consumer Defense Law No. 24.240',
    ],
    regulator: 'Agencia de Acceso a la Información Pública (AAIP)',
    minAge: '13+ (progressive autonomy and parental consent per Civil & Commercial Code)',
    responseSla: '10 calendar days for access · 5 business days for rectification/deletion',
    breachWindow: 'Prompt notification to AAIP and affected users',
    grievanceContact: 'Argentina Privacy Contact: privacy-ar@bellbird.ai.studio',
    privacyClauses: [
      {
        title: 'Habeas Data & Law No. 25.326 Rights',
        body: 'You have the constitutional right of Habeas Data to access your personal records free of charge (at intervals of not less than 6 months unless a legitimate interest is shown) and demand rectification, updating, or suppression. The AAIP serves as the supervisory authority for complaints.',
      },
    ],
    termsClauses: [
      {
        title: 'Argentine Consumer Defense Protections',
        body: 'Nothing in these Terms impairs mandatory rights provided by Law No. 24.240.',
      },
    ],
  },
  {
    code: 'ID',
    name: 'Indonesia',
    region: 'Asia-Pacific',
    coveredCountries: ['Republic of Indonesia'],
    governingLaws: [
      'Personal Data Protection Law (UU PDP — Law No. 27 of 2022)',
      'Electronic Information and Transactions Law (UU ITE) & GR 71/2019',
    ],
    regulator: 'Indonesian Personal Data Protection Authority & Ministry of Communication and Digital Affairs (Komdigi)',
    minAge: '18+ (parental/guardian consent required for children under UU PDP Art. 25)',
    responseSla: '3 × 24 hours for access/correction/withdrawal requests per UU PDP',
    breachWindow: '3 × 24 hours (72 hours) written notice to data subjects and PDP Authority',
    grievanceContact: 'Indonesia Privacy Officer: privacy-id@bellbird.ai.studio',
    privacyClauses: [
      {
        title: 'UU PDP Law No. 27/2022 Data Subject Rights',
        body: 'Indonesian users hold full rights to information clarity, access, rectification, termination of processing, deletion, consent withdrawal, objection to automated profiling, and data portability.',
      },
    ],
    termsClauses: [
      {
        title: 'PSE & Content Compliance (UU ITE)',
        body: 'Users must refrain from prohibited content under Indonesian law (hoaxes causing public harm, defamation, unlawful pornography, gambling, and hate speech), and BellBird handles takedown notices promptly.',
      },
    ],
  },
  {
    code: 'PH',
    name: 'Philippines',
    region: 'Asia-Pacific',
    coveredCountries: ['Republic of the Philippines'],
    governingLaws: [
      'Data Privacy Act of 2012 (Republic Act No. 10173)',
      'Cybercrime Prevention Act of 2012 (RA 10175)',
    ],
    regulator: 'National Privacy Commission (NPC Philippines)',
    minAge: '13+ (parental/guardian consent required for minors where applicable)',
    responseSla: '30 calendar days',
    breachWindow: '72 hours to NPC and affected data subjects',
    grievanceContact: 'Philippines DPO: dpo-ph@bellbird.ai.studio',
    privacyClauses: [
      {
        title: 'Data Privacy Act (RA 10173) Rights',
        body: 'Data subjects in the Philippines have the right to be informed, object, access, rectify, erase or block personal data, claim damages for unlawful processing, obtain data portability, and file complaints with the National Privacy Commission.',
      },
    ],
    termsClauses: [
      {
        title: 'Safe Community Standards',
        body: 'BellBird enforces prohibitions against cyber-libel, identity theft, online harassment, and child exploitation in cooperation with applicable Philippine laws.',
      },
    ],
  },
  {
    code: 'MY',
    name: 'Malaysia',
    region: 'Asia-Pacific',
    coveredCountries: ['Malaysia'],
    governingLaws: [
      'Personal Data Protection Act 2010 (PDPA, as amended 2024)',
      'Communications and Multimedia Act 1998 (CMA)',
    ],
    regulator: 'Personal Data Protection Commissioner (JPDP) & MCMC',
    minAge: '18+ (parental/guardian consent required for users under 18)',
    responseSla: '21 calendar days (PDPA Sec. 31)',
    breachWindow: 'Mandatory breach notification to JPDP and affected individuals per PDPA 2024 Amendment',
    grievanceContact: 'Malaysia DPO: dpo-my@bellbird.ai.studio',
    privacyClauses: [
      {
        title: 'Malaysia PDPA Principles & Data Portability',
        body: 'We adhere to Malaysia’s PDPA principles (General, Notice & Choice, Disclosure, Security, Retention, Data Integrity, and Access) and honor data portability and direct-marketing opt-out rights.',
      },
    ],
    termsClauses: [
      {
        title: 'Content Standards & Redress',
        body: 'Users must comply with Malaysian online safety standards, and moderation appeals are reviewed promptly by BellBird Trust & Safety.',
      },
    ],
  },
  {
    code: 'TH',
    name: 'Thailand',
    region: 'Asia-Pacific',
    coveredCountries: ['Kingdom of Thailand'],
    governingLaws: [
      'Personal Data Protection Act B.E. 2562 (Thailand PDPA 2019)',
      'Computer-Related Crime Act B.E. 2550 (as amended)',
    ],
    regulator: 'Personal Data Protection Committee (PDPC Thailand)',
    minAge: '10–20 (parental consent rules per Thailand PDPA Sec. 20)',
    responseSla: '30 calendar days',
    breachWindow: '72 hours to PDPC Thailand',
    grievanceContact: 'Thailand Privacy Contact: privacy-th@bellbird.ai.studio',
    privacyClauses: [
      {
        title: 'Thailand PDPA Data Subject Rights',
        body: 'Residents of Thailand have rights to withdraw consent, access and copy personal data, request data portability, object to processing, request erasure/anonymization, restrict processing, and rectify inaccurate records.',
      },
    ],
    termsClauses: [
      {
        title: 'Computer-Related Crime Act Compliance',
        body: 'Users agree not to import distorted, forged, or unlawful computer data or violate public safety and privacy protections under Thai law.',
      },
    ],
  },
  {
    code: 'VN',
    name: 'Vietnam',
    region: 'Asia-Pacific',
    coveredCountries: ['Socialist Republic of Vietnam'],
    governingLaws: [
      'Decree No. 13/2023/ND-CP on Personal Data Protection (PDPD)',
      'Law on Cybersecurity No. 24/2018/QH14',
    ],
    regulator: 'Department of Cybersecurity and High-Tech Crime Prevention (A05 — Ministry of Public Security)',
    minAge: '16+ (children aged 7–15 require both child and parental/guardian consent per Decree 13)',
    responseSla: '72 hours for consent withdrawal, deletion, and restriction requests (Decree 13)',
    breachWindow: '72 hours to Ministry of Public Security (A05)',
    grievanceContact: 'Vietnam Privacy Contact: privacy-vn@bellbird.ai.studio',
    privacyClauses: [
      {
        title: 'Decree 13/2023/ND-CP Strict Timelines & Rights',
        body: 'Under Vietnam’s PDPD, BellBird respects your 11 statutory data subject rights—including the right to be informed, consent, access, withdraw consent, delete data, restrict processing, and claim compensation—and acts on data requests within 72 hours.',
      },
    ],
    termsClauses: [
      {
        title: 'Vietnam Cybersecurity & Content Rules',
        body: 'Users in Vietnam must follow local laws prohibiting fraudulent accounts, harassment, and unlawful content, with transparent in-app reporting.',
      },
    ],
  },
  {
    code: 'TR',
    name: 'Turkey (Türkiye)',
    region: 'Europe',
    coveredCountries: ['Republic of Türkiye'],
    governingLaws: [
      'Law on the Protection of Personal Data No. 6698 (KVKK — Amended 2024)',
      'Internet Law No. 5651',
    ],
    regulator: 'Personal Data Protection Authority (KVKK) & BTK',
    minAge: '13+ (parental consent for minors under Turkish Civil Code)',
    responseSla: '30 calendar days (KVKK Art. 13)',
    breachWindow: '72 hours to KVKK Board',
    grievanceContact: 'Türkiye Privacy Contact: privacy-tr@bellbird.ai.studio',
    privacyClauses: [
      {
        title: 'KVKK Article 11 Rights',
        body: 'Under Article 11 of Law No. 6698, data subjects in Türkiye may learn whether personal data is processed, request information and purpose verification, demand correction, erasure, or destruction, object to automated adverse analyses, and claim compensation for unlawful damage.',
      },
    ],
    termsClauses: [
      {
        title: 'Law No. 5651 Content & Takedown Compliance',
        body: 'BellBird responds to valid rights-infringement and personal-rights violation notices in accordance with Law No. 5651 and provides clear appeal pathways.',
      },
    ],
  },
  {
    code: 'IL',
    name: 'Israel',
    region: 'Middle East & Africa',
    coveredCountries: ['State of Israel'],
    governingLaws: [
      'Protection of Privacy Law, 5741-1981 (including Amendment 13)',
      'Privacy Protection (Data Security) Regulations, 5777-2017',
    ],
    regulator: 'Privacy Protection Authority (PPA Israel)',
    minAge: '13+ (guardian consent rules under Legal Capacity and Guardianship Law)',
    responseSla: '30 calendar days',
    breachWindow: 'Immediate notification to PPA for severe security incidents',
    grievanceContact: 'Israel Privacy Contact: privacy-il@bellbird.ai.studio',
    privacyClauses: [
      {
        title: 'Protection of Privacy Law Rights',
        body: 'Israeli residents hold statutory rights to inspect personal information stored in databases, request correction or deletion of inaccurate or outdated records, and expect strict technical and organizational security controls.',
      },
    ],
    termsClauses: [
      {
        title: 'Israel Consumer & Defamation Safeguards',
        body: 'Users must respect privacy and anti-defamation protections under Israeli law; statutory consumer rights remain intact.',
      },
    ],
  },
  {
    code: 'NZ',
    name: 'New Zealand',
    region: 'Asia-Pacific',
    coveredCountries: ['New Zealand (Aotearoa)'],
    governingLaws: [
      'Privacy Act 2020 (Information Privacy Principles 1–13)',
      'Harmful Digital Communications Act 2015 (HDCA)',
      'Consumer Guarantees Act 1993',
    ],
    regulator: 'Office of the Privacy Commissioner (OPC NZ) & Netsafe',
    minAge: '13+ (heightened care for under-18s under IPP 4)',
    responseSla: '20 working days (Privacy Act 2020 Sec. 44)',
    breachWindow: 'As soon as practicable (benchmark 72 hours) to OPC NZ for notifiable privacy breaches',
    grievanceContact: 'New Zealand Privacy Officer: privacy-nz@bellbird.ai.studio',
    privacyClauses: [
      {
        title: 'Information Privacy Principles (IPPs 1–13)',
        body: 'BellBird complies with New Zealand’s 13 Information Privacy Principles, including strict overseas disclosure safeguards (IPP 12) and fast access/correction handling within 20 working days.',
      },
    ],
    termsClauses: [
      {
        title: 'Harmful Digital Communications Act (HDCA) Safe Harbour',
        body: 'Users can report abusive or harmful communications directly in-app; BellBird processes HDCA complaints promptly while preserving statutory rights under the Consumer Guarantees Act 1993.',
      },
    ],
  },
  {
    code: 'CL',
    name: 'Chile',
    region: 'Americas',
    coveredCountries: ['Republic of Chile'],
    governingLaws: [
      'Personal Data Protection Law No. 21.719 (amending Law No. 19.628)',
      'Consumer Protection Law No. 19.496',
    ],
    regulator: 'Personal Data Protection Agency (Agencia de Protección de Datos Personales)',
    minAge: '14+ (parental consent required for children under 14; adolescents 14–16 protected)',
    responseSla: '30 calendar days',
    breachWindow: 'Prompt notification to the Data Protection Agency and affected individuals',
    grievanceContact: 'Chile Privacy Contact: privacy-cl@bellbird.ai.studio',
    privacyClauses: [
      {
        title: 'Law No. 21.719 ARCO+ & Portability Rights',
        body: 'Residents of Chile hold rights to access, rectify, suppress, oppose, block, and port personal data, plus transparency over automated decision-making.',
      },
    ],
    termsClauses: [
      {
        title: 'Chilean Consumer Law',
        body: 'Mandatory consumer rights under Law No. 19.496 apply without waiver.',
      },
    ],
  },
  {
    code: 'CO',
    name: 'Colombia',
    region: 'Americas',
    coveredCountries: ['Republic of Colombia'],
    governingLaws: [
      'Statutory Law 1581 of 2012 (General Regime for Personal Data Protection)',
      'Decree 1377 of 2013 & Consumer Statute (Law 1480 of 2011)',
    ],
    regulator: 'Superintendencia de Industria y Comercio (SIC)',
    minAge: '14+ (superior interest of children & adolescents under Law 1581 Art. 7)',
    responseSla: '10 business days for inquiries · 15 business days for claims',
    breachWindow: '15 business days to SIC RNBD portal upon detecting a security incident',
    grievanceContact: 'Colombia Habeas Data Desk: privacy-co@bellbird.ai.studio',
    privacyClauses: [
      {
        title: 'Habeas Data & Law 1581 Rights',
        body: 'You have the right to know, update, rectify, and suppress personal data, request proof of authorization, revoke consent, and file complaints with the Superintendencia de Industria y Comercio (SIC).',
      },
    ],
    termsClauses: [
      {
        title: 'Colombian Consumer Protections',
        body: 'All non-waivable protections under Colombia’s Consumer Statute (Law 1480 of 2011) remain in full effect.',
      },
    ],
  },
  {
    code: 'EG',
    name: 'Egypt',
    region: 'Middle East & Africa',
    coveredCountries: ['Arab Republic of Egypt'],
    governingLaws: [
      'Personal Data Protection Law No. 151 of 2020',
      'Anti-Cyber and Information Technology Crimes Law No. 175 of 2018',
    ],
    regulator: 'Personal Data Protection Center (Egypt)',
    minAge: '18+ (guardian consent for minors)',
    responseSla: '6 business days for data subject requests per Law 151/2020',
    breachWindow: '72 hours to Personal Data Protection Center (24 hours if national security affected)',
    grievanceContact: 'Egypt Privacy Contact: privacy-eg@bellbird.ai.studio',
    privacyClauses: [
      {
        title: 'Law No. 151 of 2020 Rights',
        body: 'Residents of Egypt have the right to know, inspect, access, correct, amend, erase, restrict, or withdraw consent for personal data processing and be notified of security breaches.',
      },
    ],
    termsClauses: [
      {
        title: 'Cyber Crime Law Compliance',
        body: 'Users must respect privacy, account security, and lawful online conduct under Egyptian law.',
      },
    ],
  },
  {
    code: 'ROW-EU',
    name: 'Other European Countries (Non-EEA)',
    region: 'Europe',
    coveredCountries: [
      'Albania', 'Andorra', 'Armenia', 'Azerbaijan', 'Belarus', 'Bosnia and Herzegovina',
      'Georgia', 'Moldova', 'Monaco', 'Montenegro', 'North Macedonia', 'San Marino',
      'Serbia', 'Ukraine', 'Vatican City',
    ],
    governingLaws: [
      'Council of Europe Convention 108 / 108+',
      'National Personal Data Protection & Electronic Communications Laws',
    ],
    regulator: 'Competent National Data Protection Authority',
    minAge: '14+–16+ (per national digital consent law)',
    responseSla: '30 calendar days',
    breachWindow: '72 hours to competent national authority where mandated',
    grievanceContact: 'Europe Privacy Desk: privacy-eu@bellbird.ai.studio',
    privacyClauses: [
      {
        title: 'Convention 108+ & National Safeguards',
        body: 'BellBird extends GDPR-grade rights—access, rectification, erasure, portability, and consent withdrawal—to users across all non-EEA European states in alignment with Convention 108+ and local statutes.',
      },
    ],
    termsClauses: [
      {
        title: 'Local Consumer & Statutory Protections',
        body: 'Mandatory consumer, privacy, and speech-safety protections enacted by your national parliament remain fully enforceable.',
      },
    ],
  },
  {
    code: 'ROW-AM',
    name: 'Other Americas & Caribbean Countries',
    region: 'Americas',
    coveredCountries: [
      'Antigua and Barbuda', 'Bahamas', 'Barbados', 'Belize', 'Bolivia', 'Costa Rica',
      'Cuba', 'Dominica', 'Dominican Republic', 'Ecuador', 'El Salvador', 'Grenada',
      'Guatemala', 'Guyana', 'Haiti', 'Honduras', 'Jamaica', 'Nicaragua', 'Panama',
      'Paraguay', 'Peru', 'Saint Kitts and Nevis', 'Saint Lucia', 'Saint Vincent and the Grenadines',
      'Suriname', 'Trinidad and Tobago', 'Uruguay', 'Venezuela',
    ],
    governingLaws: [
      'Ibero-American Data Protection Standards (RIPD)',
      'National Habeas Data & Privacy Acts (incl. Uruguay Law 18.331, Peru Law 29733, Ecuador LOPDP, Panama Law 81, Jamaica DPA)',
    ],
    regulator: 'Competent National Data Protection / Habeas Data Authority',
    minAge: '13+–18+ (per national minor consent regulations)',
    responseSla: '15–30 calendar days (or shorter statutory window where applicable)',
    breachWindow: '72 hours (or immediate where mandated by local statute)',
    grievanceContact: 'Americas Privacy Desk: privacy-americas@bellbird.ai.studio',
    privacyClauses: [
      {
        title: 'Habeas Data & Regional Data Rights',
        body: 'Users across Latin America and the Caribbean receive full access, update, rectification, deletion, portability, and consent-revocation controls consistent with Uruguay Law 18.331, Peru Law 29733, Ecuador LOPDP, Panama Law 81, Costa Rica Law 8968, and Caribbean Data Protection Acts.',
      },
    ],
    termsClauses: [
      {
        title: 'Mandatory Consumer Rights',
        body: 'Local statutory consumer warranties and non-waivable civil rights in your country prevail over any conflicting clause.',
      },
    ],
  },
  {
    code: 'ROW-APAC',
    name: 'Other Asia-Pacific Countries',
    region: 'Asia-Pacific',
    coveredCountries: [
      'Afghanistan', 'Bangladesh', 'Bhutan', 'Brunei', 'Cambodia', 'Fiji', 'Hong Kong SAR',
      'Kazakhstan', 'Kyrgyzstan', 'Laos', 'Macau SAR', 'Maldives', 'Mongolia', 'Myanmar',
      'Nepal', 'Pakistan', 'Papua New Guinea', 'Samoa', 'Solomon Islands', 'Sri Lanka',
      'Taiwan', 'Tajikistan', 'Timor-Leste', 'Tonga', 'Turkmenistan', 'Uzbekistan', 'Vanuatu',
    ],
    governingLaws: [
      'APEC Privacy Framework & Cross-Border Privacy Rules',
      'National Data Protection Acts (incl. Hong Kong PDPO, Taiwan PDPA, Sri Lanka PDPA 2022, Kazakhstan Data Law, Nepal Privacy Act)',
    ],
    regulator: 'Competent National Privacy Commissioner / Telecommunications Authority',
    minAge: '13+–18+ (per national age of majority / digital consent law)',
    responseSla: '30 calendar days (40 days under HK PDPO; shorter where locally mandated)',
    breachWindow: '72 hours or as soon as practicable under local law',
    grievanceContact: 'APAC Privacy Desk: privacy-apac@bellbird.ai.studio',
    privacyClauses: [
      {
        title: 'Regional Privacy Protections (HK PDPO, Taiwan PDPA, Sri Lanka PDPA & Others)',
        body: 'BellBird applies transparent notice, purpose limitation, security safeguards, and full access, correction, and deletion rights across all Asia-Pacific territories.',
      },
    ],
    termsClauses: [
      {
        title: 'Local Statutory Compliance',
        body: 'BellBird honors mandatory local consumer protection, online safety, and statutory takedown requirements across every Asia-Pacific jurisdiction.',
      },
    ],
  },
  {
    code: 'ROW-MEA',
    name: 'Other Middle East & Africa Countries',
    region: 'Middle East & Africa',
    coveredCountries: [
      'Algeria', 'Angola', 'Bahrain', 'Benin', 'Botswana', 'Burkina Faso', 'Burundi',
      'Cabo Verde', 'Cameroon', 'Central African Republic', 'Chad', 'Comoros', 'Congo',
      'Côte d’Ivoire', 'DR Congo', 'Djibouti', 'Equatorial Guinea', 'Eritrea', 'Eswatini',
      'Ethiopia', 'Gabon', 'Gambia', 'Ghana', 'Guinea', 'Guinea-Bissau', 'Iran', 'Iraq',
      'Jordan', 'Kuwait', 'Lebanon', 'Lesotho', 'Liberia', 'Libya', 'Madagascar', 'Malawi',
      'Mali', 'Mauritania', 'Mauritius', 'Morocco', 'Mozambique', 'Namibia', 'Niger', 'Oman',
      'Palestine', 'Qatar', 'Rwanda', 'São Tomé and Príncipe', 'Senegal', 'Seychelles',
      'Sierra Leone', 'Somalia', 'South Sudan', 'Sudan', 'Syria', 'Tanzania', 'Togo',
      'Tunisia', 'Uganda', 'Yemen', 'Zambia', 'Zimbabwe',
    ],
    governingLaws: [
      'African Union Malabo Convention on Cyber Security and Personal Data Protection',
      'National Data Protection Laws (incl. Bahrain PDPL, Qatar PDPPL, Oman PDPL, Jordan PDPL 2023, Ghana DPA, Morocco Law 09-08, Rwanda Law 058/2021, Uganda DPPA, Mauritius DPA, Tanzania PDPA)',
    ],
    regulator: 'Competent National Data Protection Authority / Commission',
    minAge: '18+ (or national age of digital consent with guardian authorization)',
    responseSla: '30 calendar days (or shorter statutory window)',
    breachWindow: '72 hours to competent national authority where required',
    grievanceContact: 'MEA Privacy Desk: privacy-mea@bellbird.ai.studio',
    privacyClauses: [
      {
        title: 'Middle East & Africa Data Protection Standards',
        body: 'Users across all Middle East and African nations receive explicit consent controls, transparent purpose disclosure, cross-border safeguards, and direct access, correction, objection, and deletion rights aligned with GCC PDPL frameworks and African Data Protection Acts.',
      },
    ],
    termsClauses: [
      {
        title: 'Regional Statutory Rights & Community Safety',
        body: 'Mandatory national laws governing consumer rights, lawful digital conduct, and personal dignity apply in full alongside BellBird Community Guidelines.',
      },
    ],
  },
];

export function detectDefaultCountryCode(locale?: string): string {
  if (!locale) return 'GLOBAL';
  const normalized = locale.toUpperCase();
  const regionPart = normalized.split('-')[1] || '';
  const directMatch = COUNTRY_REGULATIONS.find((c) => c.code === regionPart);
  if (directMatch) return directMatch.code;
  const euLocaleRegions = new Set([
    'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE',
    'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE', 'IS',
    'LI', 'NO',
  ]);
  if (euLocaleRegions.has(regionPart)) return 'EU';
  return 'GLOBAL';
}

export function findCountryRegulation(code: string): CountryRegulation {
  return (
    COUNTRY_REGULATIONS.find((c) => c.code === code) || COUNTRY_REGULATIONS[0]
  );
}

export type LegalDocumentType =
  | 'nda'
  | 'teacher_contract'
  | 'volunteer_agreement'
  | 'contractor_contract'
  | 'gdpr_dpa'
  | 'appointment_letter'
  | 'other'

export interface LegalTemplateSeed {
  key: string
  title: string
  document_type: LegalDocumentType
  jurisdiction: string
  governing_law_clause: string
  merge_fields: string[]
  body_template: string
  version: string
}

export interface PolicyTemplateSeed {
  key: string
  document_type: 'policy' | 'sop'
  title: string
  slug: string
  category: string
  statutory_reference: string
  target_roles: string[]
  requires_acknowledgment: boolean
  is_public: boolean
  content: string
}

export const IRISH_LAW_GOVERNING_CLAUSE =
  'This Agreement and any dispute or claim arising out of or in connection with it or its subject matter or formation shall be governed by and construed in accordance with the laws of Ireland, and the parties irrevocably submit to the exclusive jurisdiction of the Courts of Ireland.'

export const DEFAULT_IRISH_LAW_LEGAL_TEMPLATES: LegalTemplateSeed[] = [
  {
    key: 'irish-teacher-nda',
    title: 'Teacher & Educator Non-Disclosure Agreement',
    document_type: 'nda',
    jurisdiction: 'Ireland',
    governing_law_clause: IRISH_LAW_GOVERNING_CLAUSE,
    merge_fields: [
      'reference_number',
      'effective_date',
      'organization_name',
      'charity_number',
      'organization_address',
      'party_full_name',
      'party_email',
      'party_address',
      'party_role',
    ],
    version: '1.0',
    body_template: `NON-DISCLOSURE AND CONFIDENTIALITY AGREEMENT (IRELAND)

Reference: {{reference_number}}
Effective Date: {{effective_date}}

BETWEEN:
1. {{organization_name}} (Registered Charity / Entity No: {{charity_number}}), of {{organization_address}} ("the Organization"); and
2. {{party_full_name}} ({{party_email}}), of {{party_address}}, acting in the capacity of {{party_role}} ("the Recipient").

1. PURPOSE & SCOPE
The Organization wishes to disclose confidential academic materials, curriculum designs, student and parent personal data, safeguarding records, and operational know-how solely to enable the Recipient to perform authorised teaching, mentoring, or administrative duties for eYogi Gurukul / SSH University.

2. CONFIDENTIAL INFORMATION
"Confidential Information" includes all non-public information in written, oral, electronic, or visual form, including:
(a) Student, minor, and parent personal data protected under the EU General Data Protection Regulation (GDPR) and the Irish Data Protection Act 2018;
(b) Safeguarding notifications, Garda vetting disclosures, and internal compliance files;
(c) Proprietary lesson plans, assessment banks, DRM course materials, financial data, and donor/member records.

3. RECIPIENT OBLIGATIONS
The Recipient agrees to:
(a) Hold all Confidential Information in strict confidence and apply technical and organisational safeguards no less protective than those used for their own confidential records;
(b) Not copy, download, screen-capture, distribute, or share DRM-protected course materials or student lists outside authorised portals;
(c) Immediately report any suspected personal data breach or unauthorised disclosure to the Designated Liaison Person / Data Protection Lead within 24 hours;
(d) Return or permanently destroy all Confidential Information upon termination of engagement or upon written request.

4. SAFEGUARDING & STATUTORY COMPLIANCE
Nothing in this Agreement prevents the Recipient from making a protected disclosure under the Protected Disclosures (Amendment) Act 2022 or fulfilling mandatory child protection reporting obligations under the Children First Act 2015 to Tusla or An Garda Siochana.

5. ELECTRONIC EXECUTION
In accordance with the Electronic Commerce Act 2000 (Ireland), the parties agree that electronic signatures executed via the SSH Gurukul portal carry full legal force and effect.

6. GOVERNING LAW & JURISDICTION
${IRISH_LAW_GOVERNING_CLAUSE}

[Legal Review Notice: Standard Irish-law template provided for institutional governance; consult qualified Irish legal counsel for bespoke statutory amendments.]`,
  },
  {
    key: 'irish-teacher-service-agreement',
    title: 'Teacher / Guru Service & Conduct Agreement',
    document_type: 'teacher_contract',
    jurisdiction: 'Ireland',
    governing_law_clause: IRISH_LAW_GOVERNING_CLAUSE,
    merge_fields: [
      'reference_number',
      'effective_date',
      'organization_name',
      'charity_number',
      'organization_address',
      'party_full_name',
      'party_email',
      'party_address',
      'party_role',
      'compensation_or_terms',
    ],
    version: '1.0',
    body_template: `EDUCATOR / GURU SERVICE & CONDUCT AGREEMENT (IRELAND)

Reference: {{reference_number}}
Effective Date: {{effective_date}}

PARTIES:
Organization: {{organization_name}} (RCN: {{charity_number}}), {{organization_address}}
Educator: {{party_full_name}} ({{party_email}}), {{party_address}}

1. ENGAGEMENT & DUTIES
The Educator is appointed as {{party_role}} to deliver assigned Gurukul courses, maintain accurate attendance records, publish active-batch quizzes, and provide constructive student feedback in accordance with the Academic Calendar and Teacher Code of Conduct.

2. PRE-ACTIVATION CONDITIONS
Course and batch assignment remain strictly conditional upon:
(a) Execution of the mandatory Non-Disclosure Agreement and Child Safeguarding Statement acknowledgment;
(b) Valid Garda Vetting (National Vetting Bureau Acts 2012-2016) where interacting with minors; and
(c) Formal administrative verification and approval by the Organization.

3. INTELLECTUAL PROPERTY & COURSE MATERIALS
Course materials authored using Organization templates for assigned courses remain licensed to the Organization for institutional delivery and DRM-protected student access.

4. TERMS & COMPENSATION / SEVA BASIS
{{compensation_or_terms}}

5. DATA PROTECTION & CHILDREN FIRST
The Educator shall comply at all times with the Irish Data Protection Act 2018, EU GDPR, and the Children First Act 2015.

6. TERMINATION & GOVERNING LAW
Either party may terminate this Agreement upon 14 days' written notice, or immediately for safeguarding, confidentiality, or serious misconduct breaches.
${IRISH_LAW_GOVERNING_CLAUSE}`,
  },
  {
    key: 'irish-volunteer-seva-agreement',
    title: 'Volunteer / Seva Agreement & Code of Conduct',
    document_type: 'volunteer_agreement',
    jurisdiction: 'Ireland',
    governing_law_clause: IRISH_LAW_GOVERNING_CLAUSE,
    merge_fields: [
      'reference_number',
      'effective_date',
      'organization_name',
      'charity_number',
      'organization_address',
      'party_full_name',
      'party_email',
      'party_address',
      'compensation_or_terms',
    ],
    version: '1.0',
    body_template: `VOLUNTEER (SEVA) AGREEMENT (IRELAND)

Reference: {{reference_number}}
Effective Date: {{effective_date}}

Organization: {{organization_name}} (RCN: {{charity_number}})
Volunteer: {{party_full_name}} ({{party_email}}), {{party_address}}

1. VOLUNTARY NATURE (NO EMPLOYMENT RELATIONSHIP)
The Volunteer agrees to contribute time on a strictly voluntary (seva) basis to support charitable educational and community activities. Nothing in this Agreement creates a contract of employment under Irish employment law.

2. ROLE & COMMITMENT
{{compensation_or_terms}}

3. SAFEGUARDING, VETTING & CONFIDENTIALITY
Where duties involve children or vulnerable persons, the Volunteer must complete Garda Vetting under the National Vetting Bureau (Children and Vulnerable Persons) Acts 2012-2016 and adhere to the Children First Act 2015 Safeguarding Statement and GDPR confidentiality standards.

4. GOVERNING LAW
${IRISH_LAW_GOVERNING_CLAUSE}`,
  },
  {
    key: 'irish-contractor-agreement',
    title: 'Independent Contractor Services Agreement',
    document_type: 'contractor_contract',
    jurisdiction: 'Ireland',
    governing_law_clause: IRISH_LAW_GOVERNING_CLAUSE,
    merge_fields: [
      'reference_number',
      'effective_date',
      'organization_name',
      'charity_number',
      'organization_address',
      'party_full_name',
      'party_email',
      'party_address',
      'compensation_or_terms',
    ],
    version: '1.0',
    body_template: `INDEPENDENT CONTRACTOR SERVICES AGREEMENT (IRELAND)

Reference: {{reference_number}}
Effective Date: {{effective_date}}

Client: {{organization_name}} (RCN: {{charity_number}}), {{organization_address}}
Contractor: {{party_full_name}} ({{party_email}}), {{party_address}}

1. SERVICES & INDEPENDENT STATUS
The Contractor provides professional services as an independent contractor and is solely responsible for Irish Revenue taxes, PRSI, and statutory filings.

2. FEES & INVOICING
{{compensation_or_terms}}

3. CONFIDENTIALITY & IP ASSIGNMENT
All deliverables created specifically under this engagement vest in the Client upon payment, and all Client data remains strictly confidential under GDPR and the Data Protection Act 2018.

4. GOVERNING LAW
${IRISH_LAW_GOVERNING_CLAUSE}`,
  },
  {
    key: 'irish-gdpr-dpa',
    title: 'GDPR Data Processing Addendum',
    document_type: 'gdpr_dpa',
    jurisdiction: 'Ireland',
    governing_law_clause: IRISH_LAW_GOVERNING_CLAUSE,
    merge_fields: [
      'reference_number',
      'effective_date',
      'organization_name',
      'charity_number',
      'party_full_name',
      'party_email',
      'party_address',
    ],
    version: '1.0',
    body_template: `DATA PROCESSING ADDENDUM (GDPR & IRISH DATA PROTECTION ACT 2018)

Reference: {{reference_number}}
Effective Date: {{effective_date}}

Controller: {{organization_name}} (RCN: {{charity_number}})
Processor / Authorised Party: {{party_full_name}} ({{party_email}}), {{party_address}}

1. COMPLIANCE WITH ARTICLE 28 GDPR
The Processor shall process personal data solely on documented instructions from the Controller, ensure personnel confidentiality, implement appropriate encryption and access controls, notify personal data breaches without undue delay (and within 24 hours), and delete or return all personal data upon termination.

2. SUB-PROCESSORS & TRANSFERS
No EEA external transfer or sub-processing shall occur without prior written authorisation and Standard Contractual Clauses (SCCs) where applicable.

3. GOVERNING LAW
${IRISH_LAW_GOVERNING_CLAUSE}`,
  },
]

export const DEFAULT_IRISH_LAW_POLICY_TEMPLATES: PolicyTemplateSeed[] = [
  {
    key: 'child-safeguarding-children-first',
    document_type: 'policy',
    title: 'Child Safeguarding Statement & Children First Policy (Ireland)',
    slug: 'child-safeguarding-children-first-policy',
    category: 'Child Safeguarding & Vetting',
    statutory_reference: 'Children First Act 2015 & Tusla National Guidance 2017',
    target_roles: ['teacher', 'teacher_admin', 'business_admin', 'admin', 'parent'],
    requires_acknowledgment: true,
    is_public: true,
    content: `1. PURPOSE & STATUTORY MANDATE
eYogi Gurukul Foundation is committed to safeguarding children and young people attending physical and online Gurukul programmes in accordance with the Children First Act 2015 and Tusla Children First: National Guidance for the Protection and Welfare of Children.

2. DESIGNATED LIAISON PERSON (DLP)
A named Designated Liaison Person (DLP) and Deputy DLP oversee all child protection concerns, mandatory reporting to Tusla, and liaison with An Garda Siochana.

3. MANDATED PERSONS & REPORTING SOP
Teachers and designated staff act as Mandated Persons where applicable. Any reasonable grounds for concern regarding abuse or neglect must be documented immediately, escalated to the DLP, and reported to Tusla without delay.

4. SAFE ONLINE & CLASSROOM PRACTICES
- Two-adult or recorded supervision standards for live online youth sessions where required.
- Strict prohibition on unapproved private 1-to-1 messaging with minors outside parent-visible channels.
- Mandatory annual re-acknowledgment of this policy by all teachers and volunteers.`,
  },
  {
    key: 'garda-vetting-safer-recruitment',
    document_type: 'sop',
    title: 'Garda Vetting (e-Vetting) & Safer Recruitment SOP',
    slug: 'garda-vetting-safer-recruitment-sop',
    category: 'Child Safeguarding & Vetting',
    statutory_reference: 'National Vetting Bureau (Children and Vulnerable Persons) Acts 2012-2016',
    target_roles: ['teacher', 'teacher_admin', 'business_admin', 'admin'],
    requires_acknowledgment: true,
    is_public: false,
    content: `1. MANDATORY VETTING REQUIREMENT
No teacher, mentor, or volunteer may engage in relevant work or activities with children or vulnerable persons prior to receiving a valid Garda Vetting disclosure through the National Vetting Bureau.

2. RECRUITMENT & VERIFICATION PROCEDURE
Step 1: Identity verification (NVB100 / photo ID & proof of address).
Step 2: Electronic invitation & e-Vetting completion.
Step 3: Compliance review by Business Admin / Teacher Admin before unlocking teacher approval.
Step 4: Re-vetting cycle every 3 years tracked in Compliance Management.`,
  },
  {
    key: 'charities-governance-coi',
    document_type: 'policy',
    title: 'Charities Governance Code & Conflict of Interest Policy',
    slug: 'charities-governance-conflict-of-interest',
    category: 'Charity Governance',
    statutory_reference: 'Charities Act 2009 & Charities Regulator Governance Code',
    target_roles: ['business_admin', 'teacher_admin', 'admin'],
    requires_acknowledgment: true,
    is_public: true,
    content: `1. CHARITIES REGULATOR PRINCIPLES
eYogi Gurukul Foundation upholds the six principles of the Irish Charities Regulator Governance Code: advancing charitable purpose, behaving with integrity, leading people, exercising control, working effectively, and being accountable and transparent.

2. CONFLICT OF INTEREST REGISTER
Trustees, committee members, and senior administrators must declare any actual, potential, or perceived personal or financial conflict of interest prior to decision-making and recuse themselves from affected votes or procurement approvals.`,
  },
  {
    key: 'gdpr-irish-data-protection-sop',
    document_type: 'sop',
    title: 'GDPR, Child Data Consent & Retention SOP (Ireland)',
    slug: 'gdpr-irish-data-protection-retention-sop',
    category: 'GDPR & Data Protection',
    statutory_reference: 'Data Protection Act 2018 (Ireland) & EU GDPR (2016/679)',
    target_roles: ['teacher', 'teacher_admin', 'business_admin', 'admin'],
    requires_acknowledgment: true,
    is_public: true,
    content: `1. LAWFUL BASIS & PARENTAL CONSENT
Under the Irish Data Protection Act 2018 (digital age of consent: 16), all minor learner registrations require verified parental/guardian consent and field-level AES encryption for PII (address, phone, DOB).

2. DATA SUBJECT RIGHTS & DELETION SOP
Requests for access (SAR) or erasure under GDPR Articles 15-17 are logged in /ssh-app/admin/gdpr and fulfilled within 30 calendar days.

3. BREACH ESCALATION (72-HOUR DPC RULE)
Any suspected data breach must be reported to the Data Protection Lead immediately so assessment and notification to the Irish Data Protection Commission (DPC) occurs within 72 hours where required.`,
  },
  {
    key: 'financial-controls-anti-bribery',
    document_type: 'policy',
    title: 'Financial Controls, Anti-Bribery & Fundraising Transparency Policy',
    slug: 'financial-controls-fundraising-transparency',
    category: 'Finance & Fundraising',
    statutory_reference: 'Charities Regulator Guidelines for Charitable Organisations Fundraising from the Public',
    target_roles: ['business_admin', 'admin'],
    requires_acknowledgment: true,
    is_public: true,
    content: `1. FUNDRAISING & DONATION INTEGRITY
All donations and membership dues are recorded sequentially (EYGI/REC/YYYY/MM/XXXX), reconciled against bank/SumUp/Stripe statements, and issued official receipts without storing raw payment card data (PCI DSS).

2. DUAL AUTHORISATION & ANTI-BRIBERY
Expenses above threshold require dual administrative review. Bribery, facilitation payments, or improper inducements are strictly prohibited.`,
  },
  {
    key: 'volunteer-seva-management',
    document_type: 'policy',
    title: 'Volunteer (Seva) Management & Code of Conduct Policy',
    slug: 'volunteer-seva-management-policy',
    category: 'HR & Teaching Staff',
    statutory_reference: 'Charities Regulator & Volunteer Ireland Best Practice',
    target_roles: ['teacher', 'teacher_admin', 'business_admin', 'admin'],
    requires_acknowledgment: true,
    is_public: false,
    content: `1. PURPOSE
Provides clear expectations, support, safeguarding duties, and mutual respect standards for all volunteers contributing seva across Gurukul centres and online classrooms.

2. CODE OF CONDUCT
Volunteers must uphold dignity, inclusivity, punctual communication, confidentiality of student/parent records, and adherence to Designated Liaison Person instructions.`,
  },
  {
    key: 'health-safety-classroom-sop',
    document_type: 'sop',
    title: 'Health, Safety & Classroom / Online Safeguarding SOP',
    slug: 'health-safety-classroom-sop',
    category: 'Health & Safety',
    statutory_reference: 'Safety, Health and Welfare at Work Act 2005 (Ireland)',
    target_roles: ['teacher', 'teacher_admin', 'admin'],
    requires_acknowledgment: true,
    is_public: false,
    content: `1. PHYSICAL GURUKUL SAFETY
Teachers and centre coordinators must inspect classrooms for fire exits, first-aid kit availability, emergency parent contact readiness, and sign-in/sign-out attendance logs for all minors.

2. VIRTUAL CLASSROOM SAFETY
Waiting rooms, host-only screen sharing controls, and authorised enrolment rosters must be active before admitting learners.`,
  },
  {
    key: 'protected-disclosures-whistleblowing',
    document_type: 'policy',
    title: 'Protected Disclosures (Whistleblowing) Policy (Ireland)',
    slug: 'protected-disclosures-whistleblowing-policy',
    category: 'Charity Governance',
    statutory_reference: 'Protected Disclosures (Amendment) Act 2022 (Ireland)',
    target_roles: ['teacher', 'teacher_admin', 'business_admin', 'admin'],
    requires_acknowledgment: true,
    is_public: true,
    content: `1. SAFE REPORTING CHANNELS
Workers, teachers, volunteers, and trustees may report relevant wrongdoings (safeguarding failures, financial impropriety, legal breaches, health & safety risks) in confidence without fear of penalisation.

2. ACKNOWLEDGMENT & INVESTIGATION TIMELINES
Disclosures are acknowledged in writing within 7 days and diligently followed up with feedback within 3 months in accordance with the 2022 Act.`,
  },
  {
    key: 'edi-anti-bullying-policy',
    document_type: 'policy',
    title: 'Equality, Diversity & Inclusion (EDI) & Anti-Bullying Policy',
    slug: 'edi-anti-bullying-policy',
    category: 'HR & Teaching Staff',
    statutory_reference: 'Equal Status Acts 2000-2018 & Employment Equality Acts 1998-2015',
    target_roles: ['teacher', 'teacher_admin', 'business_admin', 'admin', 'student', 'parent'],
    requires_acknowledgment: false,
    is_public: true,
    content: `1. ZERO TOLERANCE FOR DISCRIMINATION OR BULLYING
eYogi Gurukul promotes an inclusive, welcoming learning environment free from harassment, bullying, or discrimination across all nine protected grounds under Irish equality legislation.

2. ACCESSIBILITY & ACCOMMODATION
Reasonable accommodations are supported across assessments, quizzes, and classroom delivery.`,
  },
  {
    key: 'complaints-incident-escalation-sop',
    document_type: 'sop',
    title: 'Complaints, Grievance & Incident Escalation SOP',
    slug: 'complaints-incident-escalation-sop',
    category: 'Academic Operations',
    statutory_reference: 'Charities Regulator Complaint Handling Standards',
    target_roles: ['teacher', 'teacher_admin', 'business_admin', 'admin'],
    requires_acknowledgment: true,
    is_public: true,
    content: `1. TRIAGE & LOGGING
All parent, student, donor, or staff complaints are logged with date, reporter, severity, and assigned owner.

2. SLA & ESCALATION
- Acknowledgement within 2 business days.
- Resolution or formal written response within 15 business days.
- Safeguarding or GDPR incidents escalate immediately under dedicated statutory SOPs.`,
  },
]

export function resolveMergePlaceholders(
  bodyTemplate: string,
  values: Record<string, string | undefined | null>,
): string {
  return bodyTemplate.replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, (_, key: string) => {
    const val = values[key]
    return val !== undefined && val !== null && String(val).trim() !== ''
      ? String(val)
      : `[${key}]`
  })
}

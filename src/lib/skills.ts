/** Skill name followed by the other ways people write it. Matching is whole-word and case-insensitive. */
const RAW = `
SQL|T-SQL|PL/SQL|PLSQL
Python|PySpark
Spark|Apache Spark|PySpark|Spark SQL
Databricks
Snowflake
Power BI|PowerBI
dbt|data build tool
Airflow|Apache Airflow|Cloud Composer
Azure Data|Azure Data Factory|ADF|Azure Synapse|Synapse
Iceberg/Delta|Delta Lake|Apache Iceberg|Iceberg|Delta tables
Tableau
Kafka|Apache Kafka|Confluent
BigQuery|Big Query
Redshift|Amazon Redshift
Hadoop|HDFS|Hive|MapReduce
AWS Glue|Glue
Scala
Talend/SSIS|SSIS|Talend
Looker|LookML
Informatica|PowerCenter|IICS|Informatica PowerCenter
Fivetran
ClickHouse
Flink|Apache Flink
Trino|Presto
Data modelling|data modeling|dimensional modelling|dimensional modeling|star schema|data vault|kimball
Data warehousing|data warehouse|DWH|EDW
ETL|ELT|ETL/ELT|data pipelines|data pipeline
Data governance|data catalog|data lineage|Collibra|Unity Catalog
Data quality|Great Expectations
Machine learning|ML|scikit-learn
Deep learning|PyTorch|TensorFlow
LLMs|LLM|generative AI|GenAI|RAG
AWS|Amazon Web Services
Azure|Microsoft Azure
GCP|Google Cloud|Google Cloud Platform
Docker
Kubernetes|K8s
Terraform
CI/CD|GitHub Actions|Jenkins|GitLab CI|continuous integration
Git|GitHub|GitLab
Linux|Unix
Java
JavaScript
TypeScript
React|React.js|ReactJS
Node.js|NodeJS
C#|.NET
C++
Go|Golang
REST APIs|REST API|RESTful|APIs
GraphQL
PostgreSQL|Postgres
MySQL
Oracle|Oracle Database
SQL Server|MSSQL
MongoDB
Elasticsearch
Excel|Microsoft Excel|MS Excel|advanced Excel
Google Sheets
PowerPoint
Statistics|statistical analysis|hypothesis testing
A/B testing|experimentation
SAP|SAP S/4HANA|SAP ECC
Salesforce
HubSpot
Jira
Agile|Scrum|Kanban
Project management|PMP|PRINCE2
Product management|product roadmap
Stakeholder management|stakeholder engagement
Team leadership|people management|led a team|team management
Mentoring|coaching
Business analysis|requirements gathering
Solution architecture|solution design
Change management
Risk management
Compliance|regulatory compliance
Auditing|audit|internal audit
Accounting|bookkeeping|general ledger
Tally|TallyPrime
QuickBooks
Financial reporting|financial statements|month-end close
Financial modelling|financial modeling
Budgeting|forecasting|budget management
Payroll
Taxation|GST|TDS|VAT
Recruitment|talent acquisition|recruiting
Employee relations
Onboarding
HRIS|Workday HCM|SuccessFactors
Customer service|customer support
Customer success|account management
Sales|business development|lead generation
Negotiation
Digital marketing|performance marketing
SEO|search engine optimisation|search engine optimization
Content writing|copywriting
Social media|social media marketing
Google Analytics|GA4
Figma
Photoshop|Adobe Photoshop
Illustrator|Adobe Illustrator
UX design|user research|wireframing
Teaching|lesson planning|curriculum development
Supply chain|supply chain management
Logistics|transportation management|TMS
Procurement|sourcing|vendor management
Inventory management|inventory control
Operations management
Six Sigma|Lean|Kaizen
Quality assurance|QA
Test automation|Selenium|Cypress|Playwright
Manual testing|test cases
Cybersecurity|information security|ISO 27001
Networking|TCP/IP|CCNA
AutoCAD
SolidWorks
EDI|EDIFACT|ANSI X12
Clinical research|GCP guidelines
Patient care
Data entry
Communication|written communication|verbal communication
Problem solving|problem-solving
`
export interface Skill { name: string; re: RegExp }
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')
/** Short everyday words need their exact capitals, or "go" and "lean" match ordinary sentences. */
const EXACT = new Set(['Go', 'Excel', 'Lean', 'Glue', 'Sales', 'Java', 'React', 'Git', 'Hive', 'Oracle', 'Looker', 'Tally', 'Illustrator', 'ML', 'RAG', 'QA', 'Azure', 'Spark'])
const part = (a: string) => `(?<![A-Za-z0-9+#])${esc(a)}(?![A-Za-z0-9+#]|\\.[a-z])`
export const SKILLS: Skill[] = RAW.trim().split('\n').map(l => {
  const all = l.split('|'); return { name: all[0], all }
}).map(({ name, all }) => {
  const exact = all.filter(a => EXACT.has(a)), loose = all.filter(a => !EXACT.has(a))
  const ci = (s: string) => s.replace(/[a-z]/gi, c => `[${c.toLowerCase()}${c.toUpperCase()}]`)
  // Build one case-sensitive pattern: loose names get [aA] classes, exact ones stay as written.
  const src = [...loose.map(a => part('\u0000').replace('\u0000', ci(esc(a)))), ...exact.map(part)].join('|')
  return { name, re: new RegExp(src) }
})
export const findSkills = (text: string) => SKILLS.filter(s => s.re.test(text)).map(s => s.name)
/** True when any of the ways of writing a skill appears in the text. */
export const hasAny = (text: string, names: string[]) => names.some(n => n.trim() && hasSkill(text, n))
export function hasSkill(text: string, name: string): boolean {
  const s = SKILLS.find(k => k.name.toLowerCase() === name.toLowerCase())
  return s ? s.re.test(text) : new RegExp(part(name), 'i').test(text)
}

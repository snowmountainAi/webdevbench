// backend/src/cron_n_comm_config.ts
/* This file is used to configure the cron and communication templates for the app
 Implement cron and communication templates only if necessary.

 - Example for cron (MUST use AWS EventBridge 6-field format):

    "cron": [
          {
            "name": "test-cron",
            "schedule": "0/5 * * * ? *",
            "args": {
              "path": "/fetchUserDataFromSource",
              "method": "POST",
              "body": {
                "message": "Hello from the cron config"
              }
            }
          }
        ],

 - Example for communication templates:

    "communication_templates": [
      {
          "friendly_name": "template_1",
          "variables": {
              "1": "Customer Name"
          },
          "types": {
              "twilio/text": {
                  "body": "Hello {{1}}, how can I help?"
              }
          }
      }
    ],

*/

export interface CronJobArgs {
  path: string;
  method: "GET" | "POST" | "PUT" | "DELETE" | "PATCH";
  body?: Record<string, unknown>;
}

export interface CronJob {
  name: string;
  schedule: string;
  args: CronJobArgs;
}

export interface CommunicationTemplateType {
  body: string;
}

export interface CommunicationTemplate {
  friendly_name: string;
  variables: Record<string, string>;
  types: Record<string, CommunicationTemplateType>;
}

export interface Config {
  cron: CronJob[];
  communication_templates: CommunicationTemplate[];
}

export const CONFIG: Config = {
  // ---------------------- START OF MODIFCATION AREA FOR LLM ----------------------
    "cron": [
      {
        "name": "deadline-alerts",
        "schedule": "30 0 * * ? *",
        "args": {
          "path": "/data/cron/deadline-alerts",
          "method": "POST"
        }
      },
      {
        "name": "daily-case-summary",
        "schedule": "30 3 * * ? *",
        "args": {
          "path": "/data/cron/daily-summary",
          "method": "POST"
        }
      },
      {
        "name": "monthly-credit-report",
        "schedule": "30 2 1 * ? *",
        "args": {
          "path": "/data/cron/monthly-credit-report",
          "method": "POST"
        }
      },
      {
        "name": "stale-case-detection",
        "schedule": "30 1 * * ? *",
        "args": {
          "path": "/data/cron/stale-case-detection",
          "method": "POST"
        }
      }
    ],
    "communication_templates": [
      {
        "friendly_name": "deadline_alert_7day",
        "variables": {
          "1": "User Name",
          "2": "Case Name",
          "3": "Deadline Date",
          "4": "Workspace Name"
        },
        "types": {
          "twilio/text": {
            "body": "Hello {{1}}, the case '{{2}}' in workspace '{{4}}' has a deadline approaching on {{3}} (7 days remaining). Please review and take necessary action."
          }
        }
      },
      {
        "friendly_name": "deadline_alert_2day",
        "variables": {
          "1": "User Name",
          "2": "Case Name",
          "3": "Deadline Date",
          "4": "Workspace Name"
        },
        "types": {
          "twilio/text": {
            "body": "URGENT: Hello {{1}}, the case '{{2}}' in workspace '{{4}}' has a deadline on {{3}} (2 days remaining). Immediate attention required."
          }
        }
      },
      {
        "friendly_name": "daily_case_summary",
        "variables": {
          "1": "User Name",
          "2": "Active Cases Count",
          "3": "Pending Analyses Count",
          "4": "Approaching Deadlines Count",
          "5": "Workspace Name"
        },
        "types": {
          "twilio/text": {
            "body": "Hello {{1}}, your daily summary for '{{5}}': {{2}} active cases, {{3}} pending analyses, {{4}} approaching deadlines."
          }
        }
      },
      {
        "friendly_name": "monthly_credit_report",
        "variables": {
          "1": "User Name",
          "2": "Total Credits Used",
          "3": "Current Balance",
          "4": "Burn Rate",
          "5": "Projected Runway Days",
          "6": "Workspace Name"
        },
        "types": {
          "twilio/text": {
            "body": "Hello {{1}}, monthly credit report for '{{6}}': {{2}} credits consumed, {{3}} remaining, burn rate {{4}}/day, projected runway {{5}} days."
          }
        }
      },
      {
        "friendly_name": "stale_case_reminder",
        "variables": {
          "1": "User Name",
          "2": "Case Name",
          "3": "Days Inactive",
          "4": "Workspace Name"
        },
        "types": {
          "twilio/text": {
            "body": "Hello {{1}}, the case '{{2}}' in '{{4}}' has been inactive for {{3}} days. Please review or consider archiving."
          }
        }
      },
      {
        "friendly_name": "stale_case_archived",
        "variables": {
          "1": "User Name",
          "2": "Case Name",
          "3": "Workspace Name"
        },
        "types": {
          "twilio/text": {
            "body": "Hello {{1}}, the case '{{2}}' in '{{3}}' has been automatically archived due to 30+ days of inactivity."
          }
        }
      },
      {
        "friendly_name": "low_credits_warning",
        "variables": {
          "1": "User Name",
          "2": "Current Balance",
          "3": "Workspace Name"
        },
        "types": {
          "twilio/text": {
            "body": "Warning: Hello {{1}}, workspace '{{3}}' has only {{2}} credits remaining. Please purchase more credits to avoid service disruption."
          }
        }
      },
      {
        "friendly_name": "critical_contradiction_alert",
        "variables": {
          "1": "User Name",
          "2": "Case Name",
          "3": "Contradiction Count",
          "4": "Workspace Name"
        },
        "types": {
          "twilio/text": {
            "body": "ALERT: {{3}} critical contradictions detected in case '{{2}}' (workspace '{{4}}'). Immediate review recommended. — {{1}}"
          }
        }
      },
      {
        "friendly_name": "report_ready_for_review",
        "variables": {
          "1": "User Name",
          "2": "Report Title",
          "3": "Case Name",
          "4": "Workspace Name"
        },
        "types": {
          "twilio/text": {
            "body": "Hello {{1}}, the report '{{2}}' for case '{{3}}' in '{{4}}' is ready for your review."
          }
        }
      },
      {
        "friendly_name": "report_changes_requested",
        "variables": {
          "1": "User Name",
          "2": "Report Title",
          "3": "Case Name",
          "4": "Workspace Name"
        },
        "types": {
          "twilio/text": {
            "body": "Hello {{1}}, changes have been requested on the report '{{2}}' for case '{{3}}' in '{{4}}'. Please review the feedback."
          }
        }
      },
      {
        "friendly_name": "report_flagged",
        "variables": {
          "1": "User Name",
          "2": "Report Title",
          "3": "Case Name",
          "4": "Workspace Name"
        },
        "types": {
          "twilio/text": {
            "body": "Hello {{1}}, the report '{{2}}' for case '{{3}}' in '{{4}}' has been flagged for issues. Please review immediately."
          }
        }
      },
      {
        "friendly_name": "member_approved",
        "variables": {
          "1": "User Name",
          "2": "Workspace Name",
          "3": "Role"
        },
        "types": {
          "twilio/text": {
            "body": "Hello {{1}}, your request to join workspace '{{2}}' has been approved. You have been assigned the role of {{3}}."
          }
        }
      },
      {
        "friendly_name": "member_join_request",
        "variables": {
          "1": "Admin Name",
          "2": "Requester Name",
          "3": "Requester Email",
          "4": "Workspace Name"
        },
        "types": {
          "twilio/text": {
            "body": "Hello {{1}}, {{2}} ({{3}}) has requested to join workspace '{{4}}'. Please review and approve or reject."
          }
        }
      }
    ]
  // ---------------------- END OF MODIFCATION AREA FOR LLM ----------------------
  };

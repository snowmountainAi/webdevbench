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
        "name": "fee-overdue-check",
        "schedule": "30 19 * * ? *",
        "args": {
          "path": "/cron/fee-overdue-check",
          "method": "POST",
          "body": {}
        }
      },
      {
        "name": "generate-monthly-fee-report",
        "schedule": "30 19 1 * ? *",
        "args": {
          "path": "/cron/generate-monthly-fee-report",
          "method": "POST",
          "body": {}
        }
      },
      {
        "name": "weekly-parent-report",
        "schedule": "30 0 ? * SAT *",
        "args": {
          "path": "/cron/weekly-parent-report",
          "method": "POST",
          "body": {}
        }
      }
    ],
    "communication_templates": [

    ]
  // ---------------------- END OF MODIFCATION AREA FOR LLM ----------------------
  };

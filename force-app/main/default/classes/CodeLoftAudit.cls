/**
 * Writes audit rows. Runs in system context on purpose: users hold no direct
 * create access on CodeLoft_Audit__c, so rows cannot be forged or removed by them.
 */
public inherited sharing class CodeLoftAudit {
    public class Entry {
        public String action;
        public String result;
        public String targetType;
        public String targetName;
        public String content;
        public String detail;

        public Entry(String action, String result, String targetType, String targetName) {
            this.action = action;
            this.result = result;
            this.targetType = targetType;
            this.targetName = targetName;
        }
    }

    public static String hash(String content) {
        if (content == null) {
            return null;
        }
        return EncodingUtil.convertToHex(Crypto.generateDigest('SHA-256', Blob.valueOf(content)));
    }

    /** Bulk safe: one DML for any number of entries. */
    public static void log(List<Entry> entries) {
        if (entries == null || entries.isEmpty()) {
            return;
        }
        List<CodeLoft_Audit__c> rows = new List<CodeLoft_Audit__c>();
        for (Entry e : entries) {
            rows.add(
                new CodeLoft_Audit__c(
                    Action__c = e.action,
                    Result__c = e.result,
                    Target_Type__c = e.targetType,
                    Target_Name__c = e.targetName,
                    Content_Hash__c = hash(e.content),
                    Detail__c = e.detail,
                    Org_Id__c = UserInfo.getOrganizationId(),
                    User__c = UserInfo.getUserId(),
                    Occurred_At__c = Datetime.now()
                )
            );
        }
        insert rows;
    }

    public static void log(Entry e) {
        log(new List<Entry>{ e });
    }
}

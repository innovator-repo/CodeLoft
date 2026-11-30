@IsTest
private class CodeLoftAuditTest {
    @IsTest
    static void hashIsStableAndNullSafe() {
        System.assertEquals(null, CodeLoftAudit.hash(null));
        System.assertEquals(CodeLoftAudit.hash('abc'), CodeLoftAudit.hash('abc'));
        System.assertEquals(64, CodeLoftAudit.hash('abc').length());
    }

    @IsTest
    static void logsBulkInOneDml() {
        List<CodeLoftAudit.Entry> es = new List<CodeLoftAudit.Entry>();
        for (Integer i = 0; i < 200; i++) {
            CodeLoftAudit.Entry e = new CodeLoftAudit.Entry('Save', 'Success', 'ApexClass', 'C' + i);
            e.content = 'body' + i;
            es.add(e);
        }
        Test.startTest();
        CodeLoftAudit.log(es);
        System.assertEquals(1, Limits.getDmlStatements());
        Test.stopTest();
        System.assertEquals(200, [SELECT COUNT() FROM CodeLoft_Audit__c]);
    }

    @IsTest
    static void emptyInputIsNoop() {
        CodeLoftAudit.log(new List<CodeLoftAudit.Entry>());
        CodeLoftAudit.log((List<CodeLoftAudit.Entry>) null);
        System.assertEquals(0, [SELECT COUNT() FROM CodeLoft_Audit__c]);
    }
}

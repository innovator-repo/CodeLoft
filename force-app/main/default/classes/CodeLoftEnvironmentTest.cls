@IsTest
private class CodeLoftEnvironmentTest {
    @IsTest
    static void productionIsAlwaysReadOnly() {
        CodeLoftEnvironment.testIsProduction = true;
        CodeLoftEnvironment.testConfiguredMode = 'Auto';
        System.assertEquals(CodeLoftEnvironment.Mode.READ_ONLY, CodeLoftEnvironment.currentMode());
        try {
            CodeLoftEnvironment.assertWritable();
            System.assert(false, 'must throw');
        } catch (CodeLoftEnvironment.WriteBlockedException e) {
            System.assert(e.getMessage().contains('read only'));
        }
    }

    @IsTest
    static void sandboxIsWritableUnlessDowngraded() {
        CodeLoftEnvironment.testIsProduction = false;
        CodeLoftEnvironment.testConfiguredMode = 'Auto';
        System.assert(CodeLoftEnvironment.canWrite());
        CodeLoftEnvironment.testConfiguredMode = 'Read_Only';
        System.assert(!CodeLoftEnvironment.canWrite());
    }

    @IsTest
    static void orgTypeDecision() {
        System.assertEquals(false, CodeLoftEnvironment.isProductionOrg(true, 'Enterprise Edition', null));
        System.assertEquals(false, CodeLoftEnvironment.isProductionOrg(false, 'Developer Edition', null));
        System.assertEquals(false, CodeLoftEnvironment.isProductionOrg(false, 'Enterprise Edition', Datetime.now()));
        System.assertEquals(true, CodeLoftEnvironment.isProductionOrg(false, 'Enterprise Edition', null));
    }

    @IsTest
    static void realOrgLookupDoesNotThrow() {
        System.assertNotEquals(null, CodeLoftEnvironment.isProduction());
    }
}

package com.eazinvoice.foundation
import org.junit.Test
import org.junit.Assert.*

class FixtureContractTest {
    private val valid = mapOf("version" to 1,"companyId" to "fixture-a","moduleId" to "dashboard","state" to "ready")
    @Test fun matchingContext() { assertEquals(WorkspaceStatus.ready,validateFixtureResponse(valid,"fixture-a","dashboard").state) }
    @Test fun rejectsStaleContext() {
        assertTrue(runCatching { validateFixtureResponse(valid,"fixture-b","dashboard") }.isFailure)
        assertTrue(runCatching { validateFixtureResponse(valid,"fixture-a","sales") }.isFailure)
    }
    @Test fun rejectsMalformed() {
        for (bad in listOf(valid+("version" to 2),valid+("state" to "posted"),valid+("extra" to true),valid+("message" to null))) {
            assertTrue(runCatching { validateFixtureResponse(bad,"fixture-a","dashboard") }.isFailure)
        }
    }
    @Test fun unicodeLength() {
        assertEquals("😀".repeat(300),validateFixtureResponse(valid+("message" to "😀".repeat(300)),"fixture-a","dashboard").message)
        assertTrue(runCatching { validateFixtureResponse(valid+("message" to "😀".repeat(301)),"fixture-a","dashboard") }.isFailure)
    }
    @Test fun moduleCatalogue() { assertEquals(15,moduleIds.toSet().size) }
}

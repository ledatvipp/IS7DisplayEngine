package io.ledat.is7display.core;
import org.junit.jupiter.api.Test;
import java.nio.file.*;
import static org.junit.jupiter.api.Assertions.*;
class LdpetArchiveTest {
 @Test void rejectsTraversalEntry() throws Exception { Path p=Files.createTempFile("bad", ".ldpet"); try(var z=new java.util.zip.ZipOutputStream(Files.newOutputStream(p))){z.putNextEntry(new java.util.zip.ZipEntry("../evil.json"));z.write("{}".getBytes());z.closeEntry();} assertThrows(Exception.class,()->LdpetArchive.read(p)); Files.deleteIfExists(p); }
}

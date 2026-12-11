export interface KotlinSourceFile {
  id: string;
  filename: string;
  packagePath: string;
  summary: string;
  code: string;
}

export const KOTLIN_FILES: KotlinSourceFile[] = [
  {
    id: 'entity',
    filename: 'TaskEntity.kt',
    packagePath: 'com.cahier.etudiant.data.local',
    summary: 'Modèle Room pour enregistrer chaque devoir en stockage local SQLite.',
    code: `package com.cahier.etudiant.data.local

import androidx.room.Entity
import androidx.room.PrimaryKey

enum class TaskPriority {
    HIGH, NORMAL, LOW
}

@Entity(tableName = "homework_tasks")
data class TaskEntity(
    @PrimaryKey
    val id: String,
    val title: String,
    val subject: String,
    val dueDate: String,
    val priority: TaskPriority = TaskPriority.NORMAL,
    val estimatedMinutes: Int = 30,
    val notes: String = "",
    val isCompleted: Boolean = false,
    val createdAt: Long = System.currentTimeMillis(),
    val completedAt: Long? = null
)`,
  },
  {
    id: 'dao',
    filename: 'TaskDao.kt',
    packagePath: 'com.cahier.etudiant.data.local',
    summary: 'Requêtes réactives Flow pour afficher les tâches en cours, terminées et ajouter un devoir.',
    code: `package com.cahier.etudiant.data.local

import androidx.room.Dao
import androidx.room.Delete
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import androidx.room.Update
import kotlinx.coroutines.flow.Flow

@Dao
interface TaskDao {
    @Query("SELECT * FROM homework_tasks WHERE isCompleted = 0 ORDER BY dueDate ASC")
    fun observeInProgressTasks(): Flow<List<TaskEntity>>

    @Query("SELECT * FROM homework_tasks WHERE isCompleted = 1 ORDER BY completedAt DESC")
    fun observeCompletedTasks(): Flow<List<TaskEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertTask(task: TaskEntity)

    @Update
    suspend fun updateTask(task: TaskEntity)

    @Delete
    suspend fun deleteTask(task: TaskEntity)

    @Query("DELETE FROM homework_tasks WHERE isCompleted = 1")
    suspend fun clearCompleted()
}`,
  },
  {
    id: 'database',
    filename: 'HomeworkDatabase.kt',
    packagePath: 'com.cahier.etudiant.data.local',
    summary: 'Instance RoomDatabase persistante hors-ligne sur l’appareil Android.',
    code: `package com.cahier.etudiant.data.local

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase

@Database(
    entities = [TaskEntity::class],
    version = 1,
    exportSchema = false
)
abstract class HomeworkDatabase : RoomDatabase() {
    abstract fun taskDao(): TaskDao

    companion object {
        @Volatile
        private var INSTANCE: HomeworkDatabase? = null

        fun getInstance(context: Context): HomeworkDatabase {
            return INSTANCE ?: synchronized(this) {
                val instance = Room.databaseBuilder(
                    context.applicationContext,
                    HomeworkDatabase::class.java,
                    "cahier_etudiant.db"
                ).build()
                INSTANCE = instance
                instance
            }
        }
    }
}`,
  },
  {
    id: 'compose',
    filename: 'CahierScreen.kt',
    packagePath: 'com.cahier.etudiant.ui',
    summary: 'Écran Jetpack Compose avec navigation mobile, mode clair/sombre et formulaire d’ajout.',
    code: `package com.cahier.etudiant.ui

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.cahier.etudiant.data.local.TaskEntity

@Composable
fun CahierApp(
    inProgress: List<TaskEntity>,
    completed: List<TaskEntity>,
    isDarkMode: Boolean,
    onToggleTheme: () -> Unit,
    onToggleTask: (TaskEntity) -> Unit,
    onAddTask: (String, String, String) -> Unit
) {
    val colorScheme = if (isDarkMode) darkColorScheme() else lightColorScheme()
    var selectedTab by remember { mutableIntStateOf(0) }
    var showFormSheet by remember { mutableStateOf(false) }

    MaterialTheme(colorScheme = colorScheme) {
        Scaffold(
            topBar = {
                TopAppBar(
                    title = { Text("Cahier — Devoirs") },
                    actions = {
                        TextButton(onClick = onToggleTheme) {
                            Text(if (isDarkMode) "Clair" else "Sombre")
                        }
                    }
                )
            },
            bottomBar = {
                NavigationBar {
                    NavigationBarItem(
                        selected = selectedTab == 0,
                        onClick = { selectedTab = 0 },
                        icon = {},
                        label = { Text("En cours (\${inProgress.size})") }
                    )
                    NavigationBarItem(
                        selected = selectedTab == 1,
                        onClick = { selectedTab = 1 },
                        icon = {},
                        label = { Text("Terminées (\${completed.size})") }
                    )
                }
            },
            floatingActionButton = {
                ExtendedFloatingActionButton(onClick = { showFormSheet = true }) {
                    Text("Nouveau devoir")
                }
            }
        ) { padding ->
            val currentList = if (selectedTab == 0) inProgress else completed
            LazyColumn(
                modifier = Modifier.fillMaxSize().padding(padding),
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                items(currentList, key = { it.id }) { task ->
                    ListItem(
                        headlineContent = { Text(task.title) },
                        supportingContent = { Text("\${task.subject} · \${task.dueDate}") },
                        leadingContent = {
                            Checkbox(
                                checked = task.isCompleted,
                                onCheckedChange = { onToggleTask(task) }
                            )
                        }
                    )
                    HorizontalDivider()
                }
            }
        }
    }
}`,
  },
];
